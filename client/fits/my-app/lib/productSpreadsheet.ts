import { BulkImportProductRow, ProductStatus } from "@/services/products";

export interface ParsedSpreadsheetResult {
  rows: BulkImportProductRow[];
  invalidRows: { rowNumber: number; name: string; reason: string }[];
  totalRows: number;
}

const TEMPLATE_HEADERS = [
  "_id",
  "name",
  "slug",
  "description",
  "brand",
  "category",
  "price",
  "discountPrice",
  "stock",
  "status",
  "isFeatured",
  "images",
  "features",
  "metaTitle",
  "metaDescription",
];

const TEMPLATE_SAMPLE_ROW = [
  "",
  "Wireless Noise-Cancelling Headphones",
  "wireless-noise-cancelling-headphones",
  "Premium over-ear wireless headphones with 40-hour battery life.",
  "Sony",
  "Audio",
  "299.99",
  "249.99",
  "25",
  "Published",
  "true",
  "https://placehold.co/600x600?text=Headphones",
  "Active Noise Cancellation | 40h Battery | USB-C Fast Charge",
  "Wireless Noise-Cancelling Headphones | Fits",
  "Shop premium wireless noise-cancelling headphones with 40-hour battery life at Fits.",
];

function escapeCsvCell(val: string) {
  if (/[",\r\n]/.test(val)) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

function escapeXml(val: string) {
  return val
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function downloadProductTemplate(format: "csv" | "excel") {
  let blob: Blob;
  let filename: string;

  if (format === "excel") {
    const headerXml = TEMPLATE_HEADERS.map(
      (h) =>
        `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`,
    ).join("");
    const sampleXml = TEMPLATE_SAMPLE_ROW.map((cell, idx) => {
      const isNum = idx === 6 || idx === 7 || idx === 8;
      return `<Cell><Data ss:Type="${isNum ? "Number" : "String"}">${escapeXml(cell)}</Data></Cell>`;
    }).join("");

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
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
   <Row>${headerXml}</Row>
   <Row>${sampleXml}</Row>
  </Table>
 </Worksheet>
</Workbook>`;
    blob = new Blob([xml], { type: "application/vnd.ms-excel;charset=utf-8;" });
    filename = "products-import-template.xls";
  } else {
    const csv =
      "\uFEFF" +
      [
        TEMPLATE_HEADERS.map(escapeCsvCell).join(","),
        TEMPLATE_SAMPLE_ROW.map(escapeCsvCell).join(","),
      ].join("\r\n");
    blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    filename = "products-import-template.csv";
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * RFC-4180 CSV parser handling quoted values, escaped quotes, and multiline cells.
 */
function parseCsvMatrix(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cell);
        cell = "";
      } else if (ch === "\r" && next === "\n") {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
        i++;
      } else if (ch === "\n" || ch === "\r") {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += ch;
      }
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

/**
 * Parses Excel SpreadsheetML XML (.xls exported by Excel / this app).
 */
function parseExcelXmlMatrix(xmlText: string): string[][] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, "application/xml");
  const rowNodes = Array.from(doc.getElementsByTagName("Row"));
  const matrix: string[][] = [];

  for (const rowNode of rowNodes) {
    const cells: string[] = [];
    const cellNodes = Array.from(rowNode.getElementsByTagName("Cell"));
    let colIdx = 0;

    for (const cellNode of cellNodes) {
      const explicitIdx =
        cellNode.getAttribute("ss:Index") || cellNode.getAttribute("Index");
      if (explicitIdx) {
        const targetIdx = Number(explicitIdx) - 1;
        while (colIdx < targetIdx) {
          cells.push("");
          colIdx++;
        }
      }
      const dataNode = cellNode.getElementsByTagName("Data")[0];
      cells.push(dataNode?.textContent ?? "");
      colIdx++;
    }

    if (cells.some((c) => c.trim() !== "")) {
      matrix.push(cells);
    }
  }

  return matrix;
}

/**
 * Minimal browser-native ZIP extractor for .xlsx OOXML files using DecompressionStream.
 */
async function readZipEntries(buffer: ArrayBuffer): Promise<Map<string, string>> {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder("utf-8");

  // Find End of Central Directory signature (0x06054b50)
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error("Invalid .xlsx file: ZIP directory not found");
  }

  const cdEntries = view.getUint16(eocdOffset + 10, true);
  let cdOffset = view.getUint32(eocdOffset + 16, true);
  const files = new Map<string, string>();

  for (let i = 0; i < cdEntries; i++) {
    if (view.getUint32(cdOffset, true) !== 0x02014b50) break;

    const method = view.getUint16(cdOffset + 10, true);
    const compSize = view.getUint32(cdOffset + 20, true);
    const nameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localOffset = view.getUint32(cdOffset + 42, true);

    const filename = decoder.decode(
      bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen),
    );
    cdOffset += 46 + nameLen + extraLen + commentLen;

    if (
      filename !== "xl/sharedStrings.xml" &&
      !filename.startsWith("xl/worksheets/sheet")
    ) {
      continue;
    }

    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const rawSlice = bytes.subarray(dataStart, dataStart + compSize);

    if (method === 0) {
      files.set(filename, decoder.decode(rawSlice));
    } else if (method === 8) {
      if (typeof DecompressionStream === "undefined") {
        throw new Error(
          "Your browser does not support .xlsx decompression. Please save the spreadsheet as CSV (.csv).",
        );
      }
      const stream = new Blob([rawSlice])
        .stream()
        .pipeThrough(new DecompressionStream("deflate-raw"));
      const decompressed = await new Response(stream).text();
      files.set(filename, decompressed);
    }
  }

  return files;
}

function colRefToIndex(ref: string): number {
  const letters = ref.replace(/[0-9]/g, "").toUpperCase();
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return idx - 1;
}

async function parseXlsxMatrix(buffer: ArrayBuffer): Promise<string[][]> {
  const entries = await readZipEntries(buffer);
  const parser = new DOMParser();

  const sharedStrings: string[] = [];
  const ssXml = entries.get("xl/sharedStrings.xml");
  if (ssXml) {
    const ssDoc = parser.parseFromString(ssXml, "application/xml");
    const siNodes = Array.from(ssDoc.getElementsByTagName("si"));
    for (const si of siNodes) {
      const tNodes = Array.from(si.getElementsByTagName("t"));
      sharedStrings.push(tNodes.map((n) => n.textContent || "").join(""));
    }
  }

  const sheetXml =
    entries.get("xl/worksheets/sheet1.xml") ||
    Array.from(entries.entries()).find(([k]) =>
      k.startsWith("xl/worksheets/sheet"),
    )?.[1];

  if (!sheetXml) {
    throw new Error("Could not locate worksheet data in .xlsx file");
  }

  const sheetDoc = parser.parseFromString(sheetXml, "application/xml");
  const rowNodes = Array.from(sheetDoc.getElementsByTagName("row"));
  const matrix: string[][] = [];

  for (const rowNode of rowNodes) {
    const rowArr: string[] = [];
    const cNodes = Array.from(rowNode.getElementsByTagName("c"));

    for (const cNode of cNodes) {
      const ref = cNode.getAttribute("r") || "";
      const colIdx = ref ? colRefToIndex(ref) : rowArr.length;
      const type = cNode.getAttribute("t");
      const vNode = cNode.getElementsByTagName("v")[0];
      const isNode = cNode.getElementsByTagName("is")[0];

      let val = "";
      if (type === "s" && vNode?.textContent) {
        val = sharedStrings[Number(vNode.textContent)] ?? "";
      } else if (type === "inlineStr" && isNode) {
        val = isNode.textContent ?? "";
      } else if (vNode?.textContent) {
        val = vNode.textContent;
      }

      while (rowArr.length < colIdx) rowArr.push("");
      rowArr[colIdx] = val;
    }

    if (rowArr.some((c) => c.trim() !== "")) {
      matrix.push(rowArr);
    }
  }

  return matrix;
}

function normalizeHeader(raw: string): string {
  const key = raw.trim().toLowerCase().replace(/[\s_-]+/g, "");
  const aliasMap: Record<string, string> = {
    id: "_id",
    productid: "_id",
    name: "name",
    productname: "name",
    title: "name",
    slug: "slug",
    urlslug: "slug",
    description: "description",
    desc: "description",
    brand: "brand",
    brandname: "brand",
    brandid: "brand",
    category: "category",
    price: "price",
    discountprice: "discountPrice",
    saleprice: "discountPrice",
    stock: "stock",
    quantity: "stock",
    qty: "stock",
    status: "status",
    isfeatured: "isFeatured",
    featured: "isFeatured",
    images: "images",
    image: "images",
    imageurls: "images",
    features: "features",
    metatitle: "metaTitle",
    seotitle: "metaTitle",
    metadescription: "metaDescription",
    seodescription: "metaDescription",
  };
  return aliasMap[key] || raw.trim();
}

function normalizeImportStatus(raw?: string): ProductStatus {
  const val = (raw || "").trim().toLowerCase();
  if (val === "draft") return "Draft";
  if (val === "archived") return "Archived";
  return "Published";
}

function splitListField(raw?: string): string[] {
  if (!raw || !raw.trim()) return [];
  const separator = raw.includes("|") ? "|" : ",";
  return raw
    .split(separator)
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function parseProductSpreadsheet(
  file: File,
): Promise<ParsedSpreadsheetResult> {
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  let matrix: string[][];

  if (ext === "xlsx") {
    const buf = await file.arrayBuffer();
    matrix = await parseXlsxMatrix(buf);
  } else if (ext === "xls" || ext === "xml") {
    const text = await file.text();
    if (text.trimStart().startsWith("<")) {
      matrix = parseExcelXmlMatrix(text);
    } else {
      matrix = parseCsvMatrix(text);
    }
  } else if (ext === "csv" || ext === "txt") {
    const text = await file.text();
    matrix = parseCsvMatrix(text);
  } else {
    throw new Error(
      "Unsupported file format. Please upload a .csv, .xlsx, or .xls file.",
    );
  }

  if (matrix.length < 2) {
    throw new Error("The file must contain a header row and at least one product row.");
  }

  const headers = matrix[0].map(normalizeHeader);
  const rows: BulkImportProductRow[] = [];
  const invalidRows: { rowNumber: number; name: string; reason: string }[] = [];

  for (let i = 1; i < matrix.length; i++) {
    const cells = matrix[i];
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h) record[h] = (cells[idx] || "").trim();
    });

    const rowNumber = i + 1;
    const name = record.name || "";
    const category = record.category || "";
    const parsedPrice = Number(record.price);

    if (!name) {
      invalidRows.push({ rowNumber, name: "(empty)", reason: "Missing product name" });
      continue;
    }
    if (!category) {
      invalidRows.push({ rowNumber, name, reason: "Missing category" });
      continue;
    }
    if (record.price === "" || Number.isNaN(parsedPrice) || parsedPrice < 0) {
      invalidRows.push({ rowNumber, name, reason: "Invalid or negative price" });
      continue;
    }

    const parsedStock =
      record.stock !== undefined && record.stock !== ""
        ? Math.max(0, Math.round(Number(record.stock)))
        : 0;

    if (Number.isNaN(parsedStock)) {
      invalidRows.push({ rowNumber, name, reason: "Invalid stock quantity" });
      continue;
    }

    const item: BulkImportProductRow = {
      name,
      category,
      price: parsedPrice,
      stock: parsedStock,
      status: normalizeImportStatus(record.status),
    };

    if (record._id) item._id = record._id;
    if (record.slug) item.slug = record.slug;
    if (record.description) item.description = record.description;
    if (record.brand) item.brand = record.brand;

    if (record.discountPrice !== undefined && record.discountPrice !== "") {
      const dp = Number(record.discountPrice);
      if (!Number.isNaN(dp) && dp >= 0) {
        item.discountPrice = dp;
      }
    }

    if (record.isFeatured !== undefined && record.isFeatured !== "") {
      item.isFeatured = ["true", "1", "yes"].includes(
        record.isFeatured.toLowerCase(),
      );
    }

    const images = splitListField(record.images);
    if (images.length > 0) item.images = images;

    const features = splitListField(record.features);
    if (features.length > 0) item.features = features;

    if (record.metaTitle || record.metaDescription) {
      item.seo = {
        ...(record.metaTitle ? { metaTitle: record.metaTitle } : {}),
        ...(record.metaDescription
          ? { metaDescription: record.metaDescription }
          : {}),
      };
    }

    rows.push(item);
  }

  return {
    rows,
    invalidRows,
    totalRows: matrix.length - 1,
  };
}
