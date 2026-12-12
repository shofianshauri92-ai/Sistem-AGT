import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
} from 'docx';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import type {
  BankQuestion,
  SchoolYear,
  Student,
  TeachingModule,
} from '../types/index.ts';
import { SCHOOL_IDENTITY } from './firebase.ts';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export function formatDateID(dateStr?: string | null): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return '-';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    const d = (ts as { toDate: () => Date }).toDate();
    return d.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  if (typeof ts === 'string' || typeof ts === 'number') {
    const d = new Date(ts);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleString('id-ID');
    }
  }
  return '-';
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function computePredicate(score: number, kkm = 75): string {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= kkm) return 'C';
  return 'D';
}

export function generateCompetencyDesc(
  subjectName: string,
  score: number,
  kkm = 75
): string {
  const mapel = subjectName || 'mata pelajaran ini';
  if (score >= 90) {
    return `Menunjukkan penguasaan sangat baik dan konsisten dalam memahami serta menerapkan kompetensi ${mapel}.`;
  }
  if (score >= 80) {
    return `Menunjukkan penguasaan baik dalam memahami dan menerapkan konsep inti ${mapel}.`;
  }
  if (score >= kkm) {
    return `Menunjukkan penguasaan cukup pada kompetensi dasar ${mapel}, perlu penguatan pada penerapan lanjut.`;
  }
  return `Memerlukan bimbingan dan remedial terstruktur untuk mencapai ketuntasan kompetensi ${mapel}.`;
}

export function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportToExcel(
  rows: Record<string, string | number | boolean | null | undefined>[],
  sheetName: string,
  fileName: string
) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  triggerDownload(
    new Blob([out], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`
  );
}

export function exportToCSV(
  rows: Record<string, string | number | boolean | null | undefined>[],
  fileName: string
) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = '\uFEFF' + XLSX.utils.sheet_to_csv(ws);
  triggerDownload(
    new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
    fileName.endsWith('.csv') ? fileName : `${fileName}.csv`
  );
}

export function exportTableToPDF(
  title: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][],
  fileName: string,
  orientation: 'portrait' | 'landscape' = 'landscape'
) {
  const docPdf = new jsPDF({ orientation, unit: 'mm', format: 'a4' });
  docPdf.setFillColor(14, 41, 75);
  docPdf.rect(0, 0, docPdf.internal.pageSize.getWidth(), 24, 'F');
  docPdf.setTextColor(255, 255, 255);
  docPdf.setFontSize(13);
  docPdf.text(SCHOOL_IDENTITY.name.toUpperCase(), 14, 10);
  docPdf.setFontSize(9);
  docPdf.text(`${title} — ${subtitle}`, 14, 17);

  autoTable(docPdf, {
    startY: 30,
    head: [headers],
    body: rows.map((r) => r.map((c) => String(c ?? ''))),
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [14, 41, 75], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  docPdf.save(fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`);
}

export async function exportModuleToDocx(mod: TeachingModule) {
  const rows: [string, string][] = [
    ['Kategori Perangkat', mod.category],
    ['Judul', mod.title],
    ['Satuan Pendidikan', mod.schoolName || SCHOOL_IDENTITY.name],
    ['Nama Guru', mod.teacherName || '-'],
    ['Mata Pelajaran', mod.subjectName || '-'],
    ['Kelas / Fase', `${mod.classLevel || '-'} / ${mod.fase || '-'}`],
    ['Tahun Ajaran / Semester', `${mod.schoolYearName || '-'} (${mod.semester})`],
    ['Alokasi Waktu', mod.alokasiWaktu || '-'],
  ];

  const identityTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: rows.map(
      ([label, val]) =>
        new TableRow({
          children: [
            new TableCell({
              width: { size: 35, type: WidthType.PERCENTAGE },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                left: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                right: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
              },
              children: [new Paragraph({ children: [new TextRun({ text: label, bold: true })] })],
            }),
            new TableCell({
              width: { size: 65, type: WidthType.PERCENTAGE },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                left: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                right: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
              },
              children: [new Paragraph(val)],
            }),
          ],
        })
    ),
  });

  const sections: [string, string | undefined][] = [
    ['1. Capaian Pembelajaran (CP)', mod.capaianPembelajaran],
    ['2. Tujuan Pembelajaran (TP)', mod.tujuanPembelajaran],
    ['3. Profil Pelajar Pancasila / Dimensi Lulusan', mod.profilPelajar],
    ['4. Pemahaman Bermakna', mod.pemahamanBermakna],
    ['5. Pertanyaan Pemantik', mod.pertanyaanPemantik],
    ['6. Materi Pembelajaran', mod.materiPembelajaran],
    ['7. Model & Metode Pembelajaran', `${mod.modelPembelajaran || '-'} | ${mod.metodePembelajaran || '-'}`],
    ['8. Langkah Pembelajaran — Pendahuluan', mod.kegiatanPendahuluan],
    ['9. Langkah Pembelajaran — Kegiatan Inti', mod.kegiatanInti],
    ['10. Langkah Pembelajaran — Penutup', mod.kegiatanPenutup],
    ['11. Asesmen', mod.asesmen],
    ['12. Pengayaan', mod.pengayaan],
    ['13. Remedial', mod.remedial],
    ['14. Refleksi Guru & Siswa', mod.refleksi],
    ['15. Lampiran', mod.lampiran],
  ];

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            heading: HeadingLevel.HEADING_1,
            children: [
              new TextRun({
                text: `${mod.category.toUpperCase()} — ${SCHOOL_IDENTITY.name.toUpperCase()}`,
                bold: true,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 240 },
            children: [new TextRun({ text: mod.title, bold: true, size: 26 })],
          }),
          identityTable,
          new Paragraph({ text: '', spacing: { after: 200 } }),
          ...sections.flatMap(([heading, body]) => [
            new Paragraph({
              heading: HeadingLevel.HEADING_2,
              spacing: { before: 200, after: 80 },
              children: [new TextRun({ text: heading, bold: true })],
            }),
            ...(body || '-')
              .split('\n')
              .map((line) => new Paragraph({ text: line, spacing: { after: 60 } })),
          ]),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeName = mod.title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 50);
  triggerDownload(blob, `${mod.category}_${safeName}.docx`);
}

export function exportModuleToPDF(mod: TeachingModule) {
  const docPdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  docPdf.setFillColor(14, 41, 75);
  docPdf.rect(0, 0, 210, 26, 'F');
  docPdf.setTextColor(255, 255, 255);
  docPdf.setFontSize(12);
  docPdf.text(`${mod.category.toUpperCase()} — ${SCHOOL_IDENTITY.name.toUpperCase()}`, 14, 11);
  docPdf.setFontSize(10);
  docPdf.text(mod.title.slice(0, 85), 14, 19);

  autoTable(docPdf, {
    startY: 32,
    head: [['Komponen Identitas', 'Keterangan']],
    body: [
      ['Satuan Pendidikan', mod.schoolName || SCHOOL_IDENTITY.name],
      ['Guru Pengampu', mod.teacherName || '-'],
      ['Mata Pelajaran', mod.subjectName || '-'],
      ['Kelas / Fase', `${mod.classLevel || '-'} / ${mod.fase || '-'}`],
      ['Tahun Ajaran / Semester', `${mod.schoolYearName || '-'} (${mod.semester})`],
      ['Alokasi Waktu', mod.alokasiWaktu || '-'],
    ],
    styles: { fontSize: 9 },
    headStyles: { fillColor: [14, 41, 75] },
  });

  const sections: [string, string][] = [
    ['Capaian Pembelajaran', mod.capaianPembelajaran || '-'],
    ['Tujuan Pembelajaran', mod.tujuanPembelajaran || '-'],
    ['Profil Pelajar Pancasila / Lulusan', mod.profilPelajar || '-'],
    ['Pemahaman Bermakna', mod.pemahamanBermakna || '-'],
    ['Pertanyaan Pemantik', mod.pertanyaanPemantik || '-'],
    ['Materi Pembelajaran', mod.materiPembelajaran || '-'],
    ['Model & Metode', `${mod.modelPembelajaran || '-'} | ${mod.metodePembelajaran || '-'}`],
    ['Pendahuluan', mod.kegiatanPendahuluan || '-'],
    ['Kegiatan Inti', mod.kegiatanInti || '-'],
    ['Penutup', mod.kegiatanPenutup || '-'],
    ['Asesmen', mod.asesmen || '-'],
    ['Pengayaan & Remedial', `Pengayaan: ${mod.pengayaan || '-'}\nRemedial: ${mod.remedial || '-'}`],
    ['Refleksi & Lampiran', `Refleksi: ${mod.refleksi || '-'}\nLampiran: ${mod.lampiran || '-'}`],
  ];

  autoTable(docPdf, {
    startY: (docPdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6,
    head: [['Bagian Perangkat Pembelajaran', 'Uraian']],
    body: sections,
    styles: { fontSize: 8.5, cellPadding: 3 },
    columnStyles: { 0: { cellWidth: 50, fontStyle: 'bold' } },
    headStyles: { fillColor: [30, 64, 175] },
  });

  const safeName = mod.title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 50);
  docPdf.save(`${mod.category}_${safeName}.pdf`);
}

export async function exportExamSheetToDocx(
  title: string,
  subjectName: string,
  classLevel: string,
  duration: string,
  questions: BankQuestion[],
  includeKeys: boolean
) {
  const letters = ['A', 'B', 'C', 'D', 'E'];
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: SCHOOL_IDENTITY.name.toUpperCase(), bold: true })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: title, bold: true, size: 24 })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 240 },
            children: [
              new TextRun({
                text: `Mata Pelajaran: ${subjectName} | Kelas: ${classLevel} | Waktu: ${duration}`,
              }),
            ],
          }),
          ...questions.flatMap((q, idx) => {
            const items: Paragraph[] = [
              new Paragraph({
                spacing: { before: 160, after: 60 },
                children: [
                  new TextRun({ text: `${idx + 1}. `, bold: true }),
                  new TextRun({ text: `${q.questionText} (Bobot: ${q.weight})` }),
                ],
              }),
            ];
            if (q.type === 'Pilihan Ganda' && q.options?.length) {
              q.options.forEach((opt, oIdx) => {
                items.push(
                  new Paragraph({
                    indent: { left: 360 },
                    text: `${letters[oIdx] || oIdx + 1}. ${opt}`,
                  })
                );
              });
            } else if (q.type === 'Benar/Salah') {
              items.push(new Paragraph({ indent: { left: 360 }, text: 'A. Benar    B. Salah' }));
            }
            if (includeKeys && q.answerKey) {
              items.push(
                new Paragraph({
                  indent: { left: 360 },
                  children: [new TextRun({ text: `Kunci: ${q.answerKey}`, italics: true, bold: true })],
                })
              );
            }
            return items;
          }),
        ],
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `Lembar_Ujian_${subjectName.replace(/\s+/g, '_')}.docx`);
}

export function exportExamSheetToPDF(
  title: string,
  subjectName: string,
  classLevel: string,
  duration: string,
  questions: BankQuestion[],
  includeKeys: boolean
) {
  const letters = ['A', 'B', 'C', 'D', 'E'];
  const docPdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  docPdf.setFillColor(14, 41, 75);
  docPdf.rect(0, 0, 210, 26, 'F');
  docPdf.setTextColor(255, 255, 255);
  docPdf.setFontSize(13);
  docPdf.text(SCHOOL_IDENTITY.name.toUpperCase(), 14, 10);
  docPdf.setFontSize(10);
  docPdf.text(`${title} — ${subjectName} (${classLevel}, ${duration})`, 14, 18);

  const bodyRows = questions.map((q, idx) => {
    let detail = q.questionText;
    if (q.type === 'Pilihan Ganda' && q.options?.length) {
      detail += '\n' + q.options.map((o, i) => `${letters[i] || i + 1}. ${o}`).join('\n');
    } else if (q.type === 'Benar/Salah') {
      detail += '\nA. Benar   B. Salah';
    }
    if (includeKeys && q.answerKey) {
      detail += `\n[Kunci: ${q.answerKey}]`;
    }
    return [String(idx + 1), `${q.type}\n(${q.difficulty})`, detail, String(q.weight)];
  });

  autoTable(docPdf, {
    startY: 32,
    head: [['No', 'Tipe', 'Butir Soal', 'Bobot']],
    body: bodyRows,
    styles: { fontSize: 9, cellPadding: 3 },
    columnStyles: { 0: { cellWidth: 10 }, 1: { cellWidth: 28 }, 3: { cellWidth: 14 } },
    headStyles: { fillColor: [14, 41, 75] },
  });

  docPdf.save(`Lembar_Ujian_${subjectName.replace(/\s+/g, '_')}.pdf`);
}

export function exportRaporToPDF(
  student: Student,
  schoolYear: SchoolYear | undefined,
  semester: string,
  subjectRows: { subject: string; kkm: number; finalScore: number; predicate: string; desc: string }[],
  attendanceCounts: { Hadir: number; Izin: number; Sakit: number; Alpa: number; Dispensasi: number },
  schoolMeta?: { name?: string; region?: string }
) {
  const schoolName = schoolMeta?.name || SCHOOL_IDENTITY.name;
  const schoolRegion = schoolMeta?.region || SCHOOL_IDENTITY.region;
  const docPdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  docPdf.setFillColor(14, 41, 75);
  docPdf.rect(0, 0, 210, 28, 'F');
  docPdf.setTextColor(255, 255, 255);
  docPdf.setFontSize(13);
  docPdf.text('LAPORAN HASIL BELAJAR SISWA (RAPOR)', 14, 11);
  docPdf.setFontSize(10);
  docPdf.text(`${schoolName} — ${schoolRegion}`, 14, 19);

  docPdf.setTextColor(15, 23, 42);
  docPdf.setFontSize(9.5);
  docPdf.text(`Nama Siswa : ${student.fullName}`, 14, 36);
  docPdf.text(`NIS / NISN : ${student.nis} / ${student.nisn}`, 14, 42);
  docPdf.text(`Kelas      : ${student.className || '-'}`, 120, 36);
  docPdf.text(`Tahun/Sem  : ${schoolYear?.name || student.schoolYearName || '-'} (${semester})`, 120, 42);

  autoTable(docPdf, {
    startY: 48,
    head: [['No', 'Mata Pelajaran', 'KKM', 'Nilai Akhir', 'Predikat', 'Capaian Kompetensi']],
    body: subjectRows.map((r, i) => [
      String(i + 1),
      r.subject,
      String(r.kkm),
      r.finalScore.toFixed(1),
      r.predicate,
      r.desc,
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [14, 41, 75] },
    columnStyles: { 0: { cellWidth: 10 }, 2: { cellWidth: 14 }, 3: { cellWidth: 20 }, 4: { cellWidth: 16 } },
  });

  const nextY = (docPdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  autoTable(docPdf, {
    startY: nextY,
    head: [['Rekapitulasi Kehadiran', 'Jumlah Hari']],
    body: [
      ['Hadir', String(attendanceCounts.Hadir)],
      ['Sakit', String(attendanceCounts.Sakit)],
      ['Izin', String(attendanceCounts.Izin)],
      ['Dispensasi', String(attendanceCounts.Dispensasi)],
      ['Tanpa Keterangan (Alpa)', String(attendanceCounts.Alpa)],
    ],
    styles: { fontSize: 8.5 },
    tableWidth: 95,
    headStyles: { fillColor: [30, 64, 175] },
  });

  docPdf.save(`Rapor_${student.nis}_${student.fullName.replace(/\s+/g, '_')}.pdf`);
}

export function downloadStudentImportTemplate() {
  const sample = [
    {
      NIS: '262710001',
      NISN: '0098765431',
      'Nama Lengkap': 'Ahmad Fauzi Pratama',
      'Tempat Lahir': 'Karawang',
      'Tanggal Lahir': '2010-05-14',
      'Jenis Kelamin': 'L',
      Alamat: 'Jl. Raya Cilamaya No. 12, Karawang',
      'Nama Orang Tua': 'H. Budi Pratama',
      'Telepon Orang Tua': '081234567890',
      Kelas: 'X-A',
      Status: 'aktif',
    },
  ];
  exportToExcel(sample, 'Template_Siswa', 'Template_Import_Siswa_SMAN1_Cilamaya.xlsx');
}

export function downloadGradeImportTemplate() {
  const sample = [
    {
      NIS: '262710001',
      NISN: '0098765431',
      'Nama Siswa': 'Ahmad Fauzi Pratama',
      Kelas: 'X-A',
      Nilai: 88,
      Catatan: 'Sangat baik dalam pemecahan masalah',
    },
  ];
  exportToExcel(sample, 'Template_Nilai', 'Template_Import_Nilai_SMAN1_Cilamaya.xlsx');
}

export async function parseSpreadsheetFile(
  file: File
): Promise<Record<string, unknown>[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];
  const ws = wb.Sheets[firstSheet];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
}

export async function parseDocxFile(
  file: File
): Promise<{ html: string; text: string }> {
  const arrayBuffer = await file.arrayBuffer();
  const htmlResult = await mammoth.convertToHtml({ arrayBuffer });
  const textResult = await mammoth.extractRawText({ arrayBuffer });
  return {
    html: htmlResult.value,
    text: textResult.value,
  };
}

export async function parsePdfFile(
  file: File
): Promise<{ text: string; numPages: number; firstPageImageBase64?: string }> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let fullText = '';
  const maxPages = Math.min(pdf.numPages, 15);
  for (let i = 1; i <= maxPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ');
    fullText += pageText + '\n\n';
  }

  let firstPageImageBase64: string | undefined;
  if (fullText.trim().length < 40 && pdf.numPages >= 1) {
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 1.5 });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      firstPageImageBase64 = canvas.toDataURL('image/png');
    }
  }

  return {
    text: fullText.trim(),
    numPages: pdf.numPages,
    firstPageImageBase64,
  };
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
    reader.readAsDataURL(file);
  });
}
