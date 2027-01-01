import PDFDocument from "pdfkit";
import type { CollectionEntry } from "astro:content";
import { type ExperienceEntry, formatCvDateRange, formatGrade, getCvEntries, groupExperiences } from "./cv";
import { safeWrapAsync } from "./wrap";

type TextBlock = {
  text: string;
  font?: string;
  size?: number;
  leading?: number;
  color?: string;
  link?: string;
};
type Row = { date: string; blocks: TextBlock[] };
const plainText = (text: string) =>
  text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();

async function renderCvPdf(entries: CollectionEntry<"more">[], portrait: Buffer): Promise<Uint8Array<ArrayBuffer>> {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 33, bottom: 32, left: 36, right: 36 },
    info: { Title: "Kasper Rynning-Tønnesen - CV", Author: "Kasper Rynning-Tønnesen" },
  });
  const chunks: Buffer[] = [];
  const result = new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(new Uint8Array(Buffer.concat(chunks))));
    doc.on("error", reject);
  });
  const left = 36;
  const contentX = 124;
  const contentWidth = doc.page.width - contentX - 36;
  const rowGap = 3;
  const sectionHeight = 17;
  let y = 33;

  function textStyle(block: TextBlock, width = contentWidth) {
    doc
      .font(block.font ?? "Helvetica")
      .fontSize(block.size ?? 9)
      .fillColor(block.color ?? "#222222");
    return { width, lineGap: (block.leading ?? 11) - doc.currentLineHeight(true), link: block.link };
  }
  function height(block: TextBlock, width = contentWidth) {
    return doc.heightOfString(block.text, textStyle(block, width)) + 1;
  }
  function rowHeight(row: Row) {
    return (
      Math.max(
        13,
        row.blocks.reduce((sum, block) => sum + height(block), 0),
      ) + rowGap
    );
  }
  function ensureSpace(required: number) {
    if (y + required <= doc.page.height - 32) {
      return;
    }
    doc.addPage();
    y = 33;
  }
  function drawRow(row: Row) {
    ensureSpace(rowHeight(row));
    doc.font("Helvetica").fontSize(8.5).fillColor("#555555").text(row.date, left, y, { width: 73, align: "right" });
    for (const block of row.blocks) {
      const blockHeight = height(block);
      doc.text(block.text, contentX, y, textStyle(block));
      y += blockHeight;
    }
    y += rowGap;
  }
  function section(title: string, firstRowHeight: number) {
    ensureSpace(sectionHeight + firstRowHeight);
    doc.font("Helvetica-Bold").fontSize(12).fillColor("#111111").text(title, left, y, { width: 73, align: "right" });
    y += sectionHeight;
  }

  doc
    .save()
    .circle(68, 65, 32)
    .clip()
    .image(portrait, left, y, { cover: [64, 64], align: "center" })
    .restore();
  doc
    .font("Helvetica-Bold")
    .fontSize(17)
    .fillColor("#111111")
    .text("Kasper Rynning-Tønnesen", contentX, y, { width: contentWidth });
  const contacts = [
    ["Oslo, Norway", undefined, "kasperrt.me", "https://kasperrt.me"],
    [
      "kasper@rynning-toennesen.email",
      "mailto:kasper@rynning-toennesen.email",
      "github.com/kasperrt",
      "https://github.com/kasperrt",
    ],
    ["+47 977 40 427", "tel:+4797740427", "linkedin.com/in/kasperrt", "https://www.linkedin.com/in/kasperrt/"],
  ];
  for (const [index, [label, link, otherLabel, otherLink]] of contacts.entries()) {
    doc.font("Helvetica").fontSize(7.5).fillColor("#444444");
    doc.text(label ?? "", contentX, y + 32 + index * 14, { width: contentWidth * 0.58, link });
    doc.text(otherLabel ?? "", contentX + contentWidth * 0.58, y + 32 + index * 14, {
      width: contentWidth * 0.42,
      link: otherLink,
    });
  }
  y += 83;

  const sections = getCvEntries(entries);
  function paragraphs(entry: ExperienceEntry) {
    return (entry.body ?? "")
      .split(/\n\s*\n/)
      .map(plainText)
      .filter(Boolean)
      .map((text) => ({ text }));
  }
  const experienceGroups = groupExperiences(sections.experiences).map(({ company, roles }) => {
    const { from, to, where, url, skills } = company.data;
    const blocks: TextBlock[] = [{ text: where ?? "", font: "Helvetica-Bold", size: 10, leading: 13, link: url }];
    if (skills?.length) {
      blocks.push({
        text: skills.join(", "),
        font: "Helvetica-Oblique",
        size: 8,
        leading: 10,
        color: "#555555",
      });
    }
    blocks.push(...paragraphs(company));
    const rows: Row[] = [{ date: formatCvDateRange(from, to, " - "), blocks }];
    for (const role of roles) {
      rows.push({
        date: formatCvDateRange(role.data.from, role.data.to, " - "),
        blocks: [{ text: role.data.positions?.join(" / ") ?? "", font: "Helvetica-Bold" }, ...paragraphs(role)],
      });
    }
    return { rows, height: rows.reduce((sum, row) => sum + rowHeight(row), 0) };
  });
  function firstRowHeight(rows: Row[]) {
    const [first] = rows;
    if (!first) {
      return 0;
    }
    return rowHeight(first);
  }
  section("Experience", experienceGroups[0]?.height ?? 0);
  for (const group of experienceGroups) {
    ensureSpace(group.height);
    for (const row of group.rows) {
      drawRow(row);
    }
    y += 6;
  }

  const labelWidth = 100;
  const pointsX = contentX + labelWidth + 12;
  const pointsWidth = contentX + contentWidth - pointsX;
  const skills = sections.skills.map(({ data }) => {
    const label = { text: data.area, font: "Helvetica-Bold" };
    const points = { text: data.points.join(", ") };
    const rowHeight = Math.max(height(label, labelWidth), height(points, pointsWidth)) + 2;
    return { label, points, rowHeight };
  });
  section("Skills", skills[0]?.rowHeight ?? 0);
  for (const { label, points, rowHeight } of skills) {
    ensureSpace(rowHeight);
    doc.text(label.text, contentX, y, textStyle(label, labelWidth));
    doc.text(points.text, pointsX, y, textStyle(points, pointsWidth));
    y += rowHeight;
  }

  const education: Row[] = sections.educations.map((entry) => {
    return {
      date: `${entry.data.from} - ${entry.data.to}`,
      blocks: [
        { text: entry.data.where, font: "Helvetica-Bold", link: entry.data.url },
        ...entry.data.grades.map((grade) => ({ text: formatGrade(grade) })),
      ],
    };
  });
  section("Education", firstRowHeight(education));
  for (const row of education) {
    drawRow(row);
  }

  doc.end();
  return result;
}

export async function createCvPdf(entries: CollectionEntry<"more">[], portrait: Buffer) {
  const [error, pdf] = await safeWrapAsync(() => renderCvPdf(entries, portrait));
  if (error) {
    return new Error("Could not generate the CV PDF", { cause: error });
  }
  return pdf;
}
