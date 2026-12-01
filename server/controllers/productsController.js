const Product = require("../models/Product");
const Brand = require("../models/Brand");

const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;

function escapeRegex(str) {
  return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildProductFilter({ search, category, brand, minPrice, maxPrice, isFeatured, status }) {
  const query = {};

  if (isFeatured !== undefined && isFeatured !== "") {
    query.isFeatured = isFeatured === "true" || isFeatured === true;
  }

  if (search && String(search).trim()) {
    const safeRegex = escapeRegex(String(search).trim());
    query.$or = [
      { name: { $regex: safeRegex, $options: "i" } },
      { slug: { $regex: safeRegex, $options: "i" } },
      { category: { $regex: safeRegex, $options: "i" } },
      { description: { $regex: safeRegex, $options: "i" } },
    ];
  }

  if (category) {
    query.category = category;
  }

  if (brand) {
    query.brand = brand;
  }

  if (status && status !== "all") {
    if (status === "Published") {
      query.status = { $in: ["Published", "Active"] };
    } else {
      query.status = status;
    }
  }

  if (minPrice || maxPrice) {
    query.price = {};
    if (minPrice) query.price.$gte = Number(minPrice);
    if (maxPrice) query.price.$lte = Number(maxPrice);
  }

  return query;
}

function normalizeStatus(status) {
  if (!status || status === "Active") return "Published";
  return status;
}

function slugify(str) {
  return String(str || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function escapeCsvCell(value) {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const EXPORT_COLUMNS = [
  { key: "_id", label: "_id", type: "String" },
  { key: "name", label: "name", type: "String" },
  { key: "slug", label: "slug", type: "String" },
  { key: "description", label: "description", type: "String" },
  { key: "brand", label: "brand", type: "String" },
  { key: "category", label: "category", type: "String" },
  { key: "price", label: "price", type: "Number" },
  { key: "discountPrice", label: "discountPrice", type: "Number" },
  { key: "stock", label: "stock", type: "Number" },
  { key: "status", label: "status", type: "String" },
  { key: "isFeatured", label: "isFeatured", type: "String" },
  { key: "images", label: "images", type: "String" },
  { key: "features", label: "features", type: "String" },
  { key: "metaTitle", label: "metaTitle", type: "String" },
  { key: "metaDescription", label: "metaDescription", type: "String" },
];

function serializeProductRow(p) {
  const brandName =
    p.brand && typeof p.brand === "object" ? p.brand.name || "" : String(p.brand || "");
  return {
    _id: String(p._id || ""),
    name: p.name || "",
    slug: p.slug || "",
    description: p.description || "",
    brand: brandName,
    category: p.category || "",
    price: p.price ?? 0,
    discountPrice: p.discountPrice ?? "",
    stock: p.stock ?? 0,
    status: normalizeStatus(p.status),
    isFeatured: p.isFeatured ? "true" : "false",
    images: Array.isArray(p.images) ? p.images.join(" | ") : "",
    features: Array.isArray(p.features) ? p.features.join(" | ") : "",
    metaTitle: p.seo?.metaTitle || "",
    metaDescription: p.seo?.metaDescription || "",
  };
}

function buildCsv(rows) {
  const header = EXPORT_COLUMNS.map((c) => escapeCsvCell(c.label)).join(",");
  const lines = rows.map((row) =>
    EXPORT_COLUMNS.map((c) => escapeCsvCell(row[c.key])).join(","),
  );
  return "\uFEFF" + [header, ...lines].join("\r\n");
}

function buildExcelXml(rows) {
  const headerCells = EXPORT_COLUMNS.map(
    (c) =>
      `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(c.label)}</Data></Cell>`,
  ).join("");

  const dataRows = rows
    .map((row) => {
      const cells = EXPORT_COLUMNS.map((c) => {
        const raw = row[c.key];
        const isNum = c.type === "Number" && raw !== "" && Number.isFinite(Number(raw));
        const cellType = isNum ? "Number" : "String";
        const val = isNum ? Number(raw) : escapeXml(raw);
        return `<Cell><Data ss:Type="${cellType}">${val}</Data></Cell>`;
      }).join("");
      return `<Row>${cells}</Row>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Header">
   <Font ss:Bold="1"/>
   <Interior ss:Color="#F3F4F6" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="Products">
  <Table>
   <Row>${headerCells}</Row>
   ${dataRows}
  </Table>
 </Worksheet>
</Workbook>`;
}

async function searchProductsQuick(req, res, next) {
  try {
    const rawQ = String(req.query.q || req.query.search || "").trim();
    const limit = Math.min(12, Math.max(1, Number(req.query.limit) || 6));

    if (!rawQ) {
      return res.json({
        message: "Search results retrieved",
        data: { data: [], total: 0 },
      });
    }

    const safeRegex = escapeRegex(rawQ);
    const prefixRegex = new RegExp(`^${safeRegex}`, "i");

    // Also match brands by name so searching "Sony" or "Apple" returns their products
    const matchingBrands = await Brand.find({
      name: { $regex: safeRegex, $options: "i" },
    })
      .select("_id")
      .lean();
    const brandIds = matchingBrands.map((b) => b._id);

    const orClauses = [
      { name: { $regex: safeRegex, $options: "i" } },
      { category: { $regex: safeRegex, $options: "i" } },
      { slug: { $regex: safeRegex, $options: "i" } },
    ];
    if (brandIds.length > 0) {
      orClauses.push({ brand: { $in: brandIds } });
    }

    const filter = {
      $and: [
        { $or: orClauses },
        {
          $or: [
            { status: { $in: ["Published", "Active"] } },
            { status: { $exists: false } },
          ],
        },
      ],
    };

    const [candidates, total] = await Promise.all([
      Product.find(filter)
        .select("_id name slug category price discountPrice stock images brand")
        .populate("brand", "name")
        .limit(limit * 2)
        .lean(),
      Product.countDocuments(filter),
    ]);

    // Prioritize prefix matches on product name for snappier relevance
    candidates.sort((a, b) => {
      const aStarts = prefixRegex.test(a.name || "") ? 0 : 1;
      const bStarts = prefixRegex.test(b.name || "") ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      return (a.name || "").localeCompare(b.name || "");
    });

    res.json({
      message: "Search results retrieved",
      data: {
        data: candidates.slice(0, limit),
        total,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function listProducts(req, res, next) {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      category,
      brand,
      minPrice,
      maxPrice,
      isFeatured,
      status,
      sort = "-createdAt",
    } = req.query;

    const query = buildProductFilter({
      search,
      category,
      brand,
      minPrice,
      maxPrice,
      isFeatured,
      status,
    });

    const skip = (Number(page) - 1) * Number(limit);

    const [products, total] = await Promise.all([
      Product.find(query)
        .sort(sort)
        .skip(skip)
        .limit(Number(limit))
        .populate("brand", "name")
        .lean(),
      Product.countDocuments(query),
    ]);

    res.json({
      message: "Products retrieved successfully",
      data: {
        data: products,
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getProduct(req, res, next) {
  try {
    const p = await Product.findById(req.params.id).populate("brand").lean();
    if (!p) return res.status(404).json({ message: "Product not found" });
    res.json({
      message: "Product retrieved successfully",
      data: p,
    });
  } catch (err) {
    next(err);
  }
}

async function createProduct(req, res, next) {
  try {
    const newP = await Product.create(req.body);
    res.status(201).json({
      message: "Product created successfully",
      data: newP,
    });
  } catch (err) {
    next(err);
  }
}

async function updateProduct(req, res, next) {
  try {
    const updates = req.body;
    const p = await Product.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).lean();
    if (!p) return res.status(404).json({ message: "Product not found" });
    res.json({
      message: "Product updated successfully",
      data: p,
    });
  } catch (err) {
    next(err);
  }
}

async function deleteProduct(req, res, next) {
  try {
    const p = await Product.findByIdAndDelete(req.params.id).lean();
    if (!p) return res.status(404).json({ message: "Product not found" });
    res.status(200).json({
      message: "Product deleted successfully",
      data: null,
    });
  } catch (err) {
    next(err);
  }
}

async function bulkUpdateProducts(req, res, next) {
  try {
    const { ids, priceAction, discountPriceAction, stockAction, status } = req.body;

    const products = await Product.find({ _id: { $in: ids } })
      .select("_id price discountPrice stock status")
      .lean();

    if (products.length === 0) {
      return res.status(404).json({ message: "No matching products found" });
    }

    const bulkOps = products.map((product) => {
      const $set = {};
      const $unset = {};

      let nextPrice = Number(product.price ?? 0);

      if (priceAction) {
        const val = Number(priceAction.value);
        switch (priceAction.mode) {
          case "set":
            nextPrice = val;
            break;
          case "increase_amount":
            nextPrice = nextPrice + val;
            break;
          case "decrease_amount":
            nextPrice = Math.max(0, nextPrice - val);
            break;
          case "increase_percent":
            nextPrice = nextPrice * (1 + val / 100);
            break;
          case "decrease_percent":
            nextPrice = Math.max(0, nextPrice * (1 - val / 100));
            break;
          default:
            break;
        }
        nextPrice = Math.round(Math.max(0, nextPrice) * 100) / 100;
        $set.price = nextPrice;
      }

      if (discountPriceAction) {
        if (discountPriceAction.mode === "clear") {
          $unset.discountPrice = "";
        } else if (
          discountPriceAction.mode === "set" &&
          discountPriceAction.value !== undefined
        ) {
          $set.discountPrice =
            Math.round(Math.max(0, Number(discountPriceAction.value)) * 100) /
            100;
        } else if (
          discountPriceAction.mode === "percent_off" &&
          discountPriceAction.value !== undefined
        ) {
          const pct = Math.min(100, Math.max(0, Number(discountPriceAction.value)));
          $set.discountPrice =
            Math.round(Math.max(0, nextPrice * (1 - pct / 100)) * 100) / 100;
        }
      }

      if (stockAction) {
        const currentStock = Number(product.stock ?? 0);
        const val = Math.round(Number(stockAction.value));
        let nextStock = currentStock;
        switch (stockAction.mode) {
          case "set":
            nextStock = Math.max(0, val);
            break;
          case "increase":
            nextStock = Math.max(0, currentStock + val);
            break;
          case "decrease":
            nextStock = Math.max(0, currentStock - val);
            break;
          default:
            break;
        }
        $set.stock = nextStock;
      }

      if (status) {
        $set.status = status;
      }

      const updateDoc = {};
      if (Object.keys($set).length > 0) updateDoc.$set = $set;
      if (Object.keys($unset).length > 0) updateDoc.$unset = $unset;

      return {
        updateOne: {
          filter: { _id: product._id },
          update: updateDoc,
        },
      };
    });

    const result = await Product.bulkWrite(bulkOps);

    res.json({
      message: `Successfully updated ${result.modifiedCount || products.length} product(s)`,
      data: {
        matchedCount: result.matchedCount ?? products.length,
        modifiedCount: result.modifiedCount ?? products.length,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function bulkImportProducts(req, res, next) {
  try {
    const { products: rows } = req.body;

    const existingBrands = await Brand.find().select("_id name").lean();
    const brandById = new Map(existingBrands.map((b) => [String(b._id), b._id]));
    const brandByName = new Map(
      existingBrands.map((b) => [b.name.trim().toLowerCase(), b._id]),
    );

    let createdCount = 0;
    let updatedCount = 0;
    const errors = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNumber = i + 2; // 1-indexed + header row

      try {
        let existingProduct = null;
        if (row._id && OBJECT_ID_RE.test(row._id)) {
          existingProduct = await Product.findById(row._id).lean();
        }
        if (!existingProduct && row.slug) {
          existingProduct = await Product.findOne({ slug: row.slug }).lean();
        }

        // Resolve brand
        let brandId = null;
        if (row.brand) {
          if (OBJECT_ID_RE.test(row.brand) && brandById.has(row.brand)) {
            brandId = brandById.get(row.brand);
          } else {
            const key = row.brand.trim().toLowerCase();
            if (brandByName.has(key)) {
              brandId = brandByName.get(key);
            } else {
              const createdBrand = await Brand.create({ name: row.brand.trim() });
              brandId = createdBrand._id;
              brandById.set(String(brandId), brandId);
              brandByName.set(key, brandId);
            }
          }
        } else if (existingProduct?.brand) {
          brandId = existingProduct.brand;
        } else if (existingBrands.length > 0) {
          brandId = existingBrands[0]._id;
        }

        if (!brandId) {
          errors.push({
            row: rowNumber,
            name: row.name,
            message: "Brand is required (no brand provided and none exist yet)",
          });
          continue;
        }

        const resolvedSlug = row.slug?.trim() || slugify(row.name);
        const validImages = Array.isArray(row.images)
          ? row.images.filter((url) => /^https?:\/\//i.test(url))
          : undefined;

        const docPayload = {
          name: row.name,
          description: row.description || existingProduct?.description || row.name,
          brand: brandId,
          category: row.category,
          price: Number(row.price),
          stock: Number(row.stock ?? 0),
          status: row.status || existingProduct?.status || "Published",
          isFeatured:
            row.isFeatured !== undefined
              ? row.isFeatured
              : Boolean(existingProduct?.isFeatured),
        };

        if (resolvedSlug) {
          docPayload.slug = resolvedSlug;
        }
        if (row.discountPrice !== undefined) {
          docPayload.discountPrice = Number(row.discountPrice);
        }
        if (validImages && validImages.length > 0) {
          docPayload.images = validImages;
        }
        if (Array.isArray(row.features) && row.features.length > 0) {
          docPayload.features = row.features;
        }
        if (row.seo && (row.seo.metaTitle || row.seo.metaDescription)) {
          docPayload.seo = {
            metaTitle: row.seo.metaTitle || existingProduct?.seo?.metaTitle || "",
            metaDescription:
              row.seo.metaDescription ||
              existingProduct?.seo?.metaDescription ||
              "",
          };
        }

        if (existingProduct) {
          await Product.findByIdAndUpdate(existingProduct._id, docPayload, {
            new: true,
            runValidators: true,
          });
          updatedCount += 1;
        } else {
          // Ensure unique slug on create
          if (docPayload.slug) {
            const slugExists = await Product.exists({ slug: docPayload.slug });
            if (slugExists) {
              docPayload.slug = `${docPayload.slug}-${Date.now().toString(36).slice(-4)}`;
            }
          }
          await Product.create(docPayload);
          createdCount += 1;
        }
      } catch (rowErr) {
        errors.push({
          row: rowNumber,
          name: row.name || `Row ${rowNumber}`,
          message: rowErr.message || "Failed to import row",
        });
      }
    }

    res.status(200).json({
      message: `Import completed: ${createdCount} created, ${updatedCount} updated${
        errors.length > 0 ? `, ${errors.length} failed` : ""
      }`,
      data: {
        createdCount,
        updatedCount,
        failedCount: errors.length,
        errors,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function exportProducts(req, res, next) {
  try {
    const format = String(req.query.format || "csv").toLowerCase();
    const { search, category, brand, status } = req.query;

    const query = buildProductFilter({ search, category, brand, status });

    const products = await Product.find(query)
      .sort("-createdAt")
      .populate("brand", "name")
      .lean();

    const rows = products.map(serializeProductRow);
    const dateStamp = new Date().toISOString().slice(0, 10);

    if (format === "excel" || format === "xls") {
      const xml = buildExcelXml(rows);
      res.setHeader("Content-Type", "application/vnd.ms-excel; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="products-${dateStamp}.xls"`,
      );
      return res.send(xml);
    }

    const csv = buildCsv(rows);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="products-${dateStamp}.csv"`,
    );
    return res.send(csv);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  searchProductsQuick,
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  bulkUpdateProducts,
  bulkImportProducts,
  exportProducts,
};
