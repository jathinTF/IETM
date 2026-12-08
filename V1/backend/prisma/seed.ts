import {
  Prisma,
  PrismaClient,
  Role,
  DataModuleType,
  DataModuleStatus,
  PublicationStatus,
  SecurityClass,
  MediaType,
  FaultStepKind,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as fs from 'fs';
import * as path from 'path';
import { DEFAULT_SETTINGS } from '../src/settings/settings.defaults';

const prisma = new PrismaClient();

const UPLOAD_DIR = path.join(process.cwd(), 'uploads');

function pdfEscape(s: string) {
  return s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

// Generates a minimal but valid single-page PDF with correct xref offsets.
function makePdf(title: string, lines: string[]): string {
  let content = `BT /F1 20 Tf 72 740 Td (${pdfEscape(title)}) Tj ET\n`;
  let y = 706;
  for (const ln of lines) {
    content += `BT /F1 12 Tf 72 ${y} Td (${pdfEscape(ln)}) Tj ET\n`;
    y -= 20;
  }
  const objs = [
    `<< /Type /Catalog /Pages 2 0 R >>`,
    `<< /Type /Pages /Kids [3 0 R] /Count 1 >>`,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>`,
    `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`,
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}endstream`,
  ];
  let pdf = `%PDF-1.4\n`;
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xrefStart = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((off) => {
    pdf += `${String(off).padStart(10, '0')} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return pdf;
}

function flatten(blocks: any[]): string {
  const parts: string[] = [];
  for (const b of blocks) {
    if (b.text) parts.push(b.text);
    if (b.items) parts.push(...b.items);
    if (b.caption) parts.push(b.caption);
    if (b.steps) for (const s of b.steps) parts.push(s.text);
    if (b.headers) parts.push(...b.headers);
    if (b.rows) for (const r of b.rows) parts.push(...r);
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

async function main() {
  console.log('Seeding IETM database...');

  // ---- Users ----
  const password = await bcrypt.hash('admin123', 10);
  const viewerPwd = await bcrypt.hash('viewer123', 10);
  const authorPwd = await bcrypt.hash('author123', 10);

  // Remove the legacy default admin if present (renamed to the org admin below)
  await prisma.user.deleteMany({ where: { email: 'admin@ietm.local' } });

  const admin = await prisma.user.upsert({
    where: { email: 'admin@techfluent.in' },
    update: { fullName: 'TechFLUENT Administrator', role: Role.ADMIN, passwordHash: password },
    create: {
      email: 'admin@techfluent.in',
      username: 'admin',
      fullName: 'TechFLUENT Administrator',
      passwordHash: password,
      role: Role.ADMIN,
    },
  });

  await prisma.user.upsert({
    where: { email: 'author@ietm.local' },
    update: {},
    create: {
      email: 'author@ietm.local',
      username: 'author',
      fullName: 'Tech Author',
      passwordHash: authorPwd,
      role: Role.AUTHOR,
    },
  });

  await prisma.user.upsert({
    where: { email: 'viewer@ietm.local' },
    update: {},
    create: {
      email: 'viewer@ietm.local',
      username: 'viewer',
      fullName: 'Field Technician',
      passwordHash: viewerPwd,
      role: Role.VIEWER,
    },
  });

  const reviewerPwd = await bcrypt.hash('reviewer123', 10);
  await prisma.user.upsert({
    where: { email: 'reviewer@ietm.local' },
    update: {},
    create: {
      email: 'reviewer@ietm.local',
      username: 'reviewer',
      fullName: 'Technical Reviewer',
      passwordHash: reviewerPwd,
      role: Role.REVIEWER,
    },
  });

  // ---- Publication ----
  const pub = await prisma.publication.upsert({
    where: { code: 'PM-IETM-DEMO-00001-00' },
    update: {},
    create: {
      code: 'PM-IETM-DEMO-00001-00',
      title: 'GT-500 Ground Power Unit — Technical Manual',
      description:
        'Operation, maintenance and illustrated parts data for the GT-500 mobile ground power unit.',
      modelIdent: 'GT500',
      issueNumber: '001',
      status: PublicationStatus.PUBLISHED,
      applicability: 'GT-500 Serial No. 1001 and subsequent',
      createdById: admin.id,
    },
  });

  // helper to create a data module
  async function dm(args: {
    dmc: string;
    title: string;
    type?: DataModuleType;
    parentId?: string | null;
    orderIndex?: number;
    content?: any[];
  }) {
    const content = args.content ?? [];
    return prisma.dataModule.upsert({
      where: { dmc: args.dmc },
      update: {
        title: args.title,
        content,
        contentText: flatten(content),
        parentId: args.parentId ?? null,
        orderIndex: args.orderIndex ?? 0,
        type: args.type ?? DataModuleType.DESCRIPTIVE,
      },
      create: {
        dmc: args.dmc,
        title: args.title,
        type: args.type ?? DataModuleType.DESCRIPTIVE,
        status: DataModuleStatus.PUBLISHED,
        publicationId: pub.id,
        parentId: args.parentId ?? null,
        orderIndex: args.orderIndex ?? 0,
        content,
        contentText: flatten(content),
      },
    });
  }

  // ---- TOC tree ----
  const chGeneral = await dm({
    dmc: 'GT500-A-00-00-00-00A-040A-D',
    title: '1. General Information',
    type: DataModuleType.CONTAINER,
    orderIndex: 0,
  });

  await dm({
    dmc: 'GT500-A-00-00-00-01A-040A-D',
    title: '1.1 System Overview',
    type: DataModuleType.DESCRIPTIVE,
    parentId: chGeneral.id,
    orderIndex: 0,
    content: [
      { id: 'b1', type: 'heading', level: 2, text: 'System Overview' },
      {
        id: 'b2',
        type: 'paragraph',
        text: 'The GT-500 is a self-contained mobile ground power unit providing 28 VDC and 115/200 VAC 400 Hz output for servicing aircraft on the flight line.',
      },
      {
        id: 'b3',
        type: 'note',
        text: 'This manual complies with an S1000D-style data module structure for interactive navigation.',
      },
      {
        id: 'b4',
        type: 'list',
        ordered: false,
        items: [
          'Continuous output power: 90 kVA',
          'DC output: 28 VDC at 1500 A peak',
          'Engine: 4-cylinder turbo-diesel',
          'Operating temperature: -32°C to +52°C',
        ],
      },
    ],
  });

  await dm({
    dmc: 'GT500-A-00-00-00-02A-040A-D',
    title: '1.2 Safety Summary',
    type: DataModuleType.DESCRIPTIVE,
    parentId: chGeneral.id,
    orderIndex: 1,
    content: [
      { id: 'b1', type: 'heading', level: 2, text: 'Safety Summary' },
      {
        id: 'b2',
        type: 'warning',
        text: 'High voltage present. Disconnect and lock out power before performing maintenance to avoid serious injury or death.',
      },
      {
        id: 'b3',
        type: 'caution',
        text: 'Do not operate the unit without the protective ground cable connected.',
      },
      {
        id: 'b4',
        type: 'paragraph',
        text: 'Personnel must wear appropriate PPE including hearing protection when the unit is running.',
      },
    ],
  });

  const chOps = await dm({
    dmc: 'GT500-A-20-00-00-00A-040A-D',
    title: '2. Operation',
    type: DataModuleType.CONTAINER,
    orderIndex: 1,
  });

  const startProc = await dm({
    dmc: 'GT500-A-20-10-00-00A-520A-T',
    title: '2.1 Startup Procedure',
    type: DataModuleType.PROCEDURAL,
    parentId: chOps.id,
    orderIndex: 0,
    content: [
      { id: 'b1', type: 'heading', level: 2, text: 'Startup Procedure' },
      {
        id: 'b2',
        type: 'caution',
        text: 'Ensure all output breakers are OFF before starting the engine.',
      },
      {
        id: 'b3',
        type: 'procedure',
        steps: [
          { text: 'Verify fuel level is above 1/4 tank.' },
          { text: 'Connect the protective ground cable to an approved earth point.' },
          { text: 'Set the MASTER switch to ON.', substeps: ['Confirm the control panel illuminates.'] },
          { text: 'Press and hold the START button until the engine stabilizes (~5 s).' },
          { text: 'Allow the engine to warm up for 3 minutes before applying load.' },
        ],
      },
    ],
  });

  await dm({
    dmc: 'GT500-A-20-20-00-00A-520A-T',
    title: '2.2 Shutdown Procedure',
    type: DataModuleType.PROCEDURAL,
    parentId: chOps.id,
    orderIndex: 1,
    content: [
      { id: 'b1', type: 'heading', level: 2, text: 'Shutdown Procedure' },
      {
        id: 'b2',
        type: 'procedure',
        steps: [
          { text: 'Set all output breakers to OFF.' },
          { text: 'Allow the engine to idle for 2 minutes to cool the turbocharger.' },
          { text: 'Set the MASTER switch to OFF.' },
          { text: 'Disconnect output cables and stow.' },
        ],
      },
    ],
  });

  const chMaint = await dm({
    dmc: 'GT500-A-30-00-00-00A-040A-D',
    title: '3. Maintenance',
    type: DataModuleType.CONTAINER,
    orderIndex: 2,
  });

  const faultDm = await dm({
    dmc: 'GT500-A-30-40-00-00A-420A-F',
    title: '3.1 Fault Isolation — Engine Will Not Start',
    type: DataModuleType.FAULT,
    parentId: chMaint.id,
    orderIndex: 0,
    content: [
      { id: 'b1', type: 'heading', level: 2, text: 'Fault Isolation: Engine Will Not Start' },
      {
        id: 'b2',
        type: 'paragraph',
        text: 'Use the interactive troubleshooting procedure below to isolate the cause of a no-start condition.',
      },
    ],
  });

  const ipcDm = await dm({
    dmc: 'GT500-A-90-00-00-00A-941A-P',
    title: '4. Illustrated Parts Catalog',
    type: DataModuleType.IPC,
    orderIndex: 3,
    content: [
      { id: 'b1', type: 'heading', level: 2, text: 'Illustrated Parts Catalog' },
      {
        id: 'b2',
        type: 'paragraph',
        text: 'Select a callout on the illustration to view the corresponding part details.',
      },
    ],
  });

  // ---- Cross reference: startup -> safety ----
  const safety = await prisma.dataModule.findUnique({
    where: { dmc: 'GT500-A-00-00-00-02A-040A-D' },
  });
  if (safety) {
    await prisma.crossReference.upsert({
      where: { fromId_toId: { fromId: startProc.id, toId: safety.id } },
      update: {},
      create: { fromId: startProc.id, toId: safety.id, label: 'See Safety Summary' },
    });
  }

  // ---- Parts & IPC ----
  const partsData = [
    { partNumber: 'GT5-FLT-001', nsn: '2910-01-234-5678', name: 'Fuel Filter Element', manufacturer: 'FilterCorp', cageCode: '1A2B3' },
    { partNumber: 'GT5-BAT-002', nsn: '6140-01-345-6789', name: 'Starter Battery 24V', manufacturer: 'PowerCell', cageCode: '4C5D6' },
    { partNumber: 'GT5-BLT-003', nsn: '3030-01-456-7890', name: 'Alternator Drive Belt', manufacturer: 'BeltPro', cageCode: '7E8F9' },
    { partNumber: 'GT5-OIL-004', nsn: '2940-01-567-8901', name: 'Oil Filter', manufacturer: 'FilterCorp', cageCode: '1A2B3' },
  ];
  const parts: any[] = [];
  for (const p of partsData) {
    parts.push(
      await prisma.part.upsert({
        where: { partNumber: p.partNumber },
        update: {},
        create: p,
      }),
    );
  }

  const figure = await prisma.ipcFigure.findFirst({ where: { dataModuleId: ipcDm.id } });
  let fig = figure;
  if (!fig) {
    fig = await prisma.ipcFigure.create({
      data: {
        dataModuleId: ipcDm.id,
        figureNumber: 'FIG-1',
        title: 'Engine Bay Components',
        orderIndex: 0,
      },
    });
    const hotspots = [
      { x: 25, y: 30 },
      { x: 60, y: 40 },
      { x: 45, y: 70 },
      { x: 75, y: 65 },
    ];
    let i = 1;
    for (const part of parts) {
      await prisma.ipcItem.create({
        data: {
          figureId: fig.id,
          itemNumber: String(i),
          partId: part.id,
          quantity: 1,
          hotspotX: hotspots[i - 1].x,
          hotspotY: hotspots[i - 1].y,
        },
      });
      i++;
    }
  }

  // ---- Interactive Fault Isolation graph ----
  const existingFault = await prisma.fault.findUnique({ where: { code: 'FI-ENG-NOSTART' } });
  if (!existingFault) {
    const fault = await prisma.fault.create({
      data: {
        dataModuleId: faultDm.id,
        code: 'FI-ENG-NOSTART',
        title: 'Engine Will Not Start',
        description: 'Isolate the cause when the engine fails to crank or start.',
      },
    });

    const s1 = await prisma.faultStep.create({
      data: { faultId: fault.id, kind: FaultStepKind.QUESTION, text: 'Does the engine crank when START is pressed?' },
    });
    const s2 = await prisma.faultStep.create({
      data: { faultId: fault.id, kind: FaultStepKind.ACTION, text: 'Check the starter battery voltage with a multimeter.', detail: 'A healthy battery should read 24-26 VDC at rest.' },
    });
    const s3 = await prisma.faultStep.create({
      data: { faultId: fault.id, kind: FaultStepKind.QUESTION, text: 'Is the battery voltage below 22 VDC?' },
    });
    const cBattery = await prisma.faultStep.create({
      data: { faultId: fault.id, kind: FaultStepKind.CAUSE, text: 'Discharged or faulty starter battery (P/N GT5-BAT-002).', detail: 'Recharge or replace the battery, then retest.' },
    });
    const s4 = await prisma.faultStep.create({
      data: { faultId: fault.id, kind: FaultStepKind.QUESTION, text: 'Does the engine crank but fail to fire?' },
    });
    const cFuel = await prisma.faultStep.create({
      data: { faultId: fault.id, kind: FaultStepKind.CAUSE, text: 'Fuel starvation — inspect/replace fuel filter (P/N GT5-FLT-001) and prime the system.' },
    });
    const cStarter = await prisma.faultStep.create({
      data: { faultId: fault.id, kind: FaultStepKind.CAUSE, text: 'Faulty starter motor or solenoid. Refer to starter removal procedure.' },
    });
    const end = await prisma.faultStep.create({
      data: { faultId: fault.id, kind: FaultStepKind.END, text: 'Fault resolved. Return unit to service and record maintenance action.' },
    });

    await prisma.fault.update({ where: { id: fault.id }, data: { startStepId: s1.id } });

    const t = (fromId: string, toId: string, label: string, orderIndex = 0) =>
      prisma.faultTransition.create({ data: { fromId, toId, label, orderIndex } });

    await t(s1.id, s4.id, 'Yes', 0);
    await t(s1.id, s2.id, 'No', 1);
    await t(s2.id, s3.id, 'Reading taken', 0);
    await t(s3.id, cBattery.id, 'Yes', 0);
    await t(s3.id, cStarter.id, 'No', 1);
    await t(s4.id, cFuel.id, 'Yes', 0);
    await t(s4.id, end.id, 'No', 1);
    await t(cBattery.id, end.id, 'Battery serviced', 0);
    await t(cFuel.id, end.id, 'Fuel system serviced', 0);
    await t(cStarter.id, end.id, 'Starter replaced', 0);
  }

  await comprehensiveSeed(admin.id);

  console.log('Seed complete — TechFLUENT Solutions Pvt Ltd');
  console.log('Login accounts:');
  console.log('  admin@techfluent.in / admin123  (ADMIN)');
  console.log('  author@ietm.local / author123 (AUTHOR)');
  console.log('  viewer@ietm.local / viewer123 (VIEWER)');
}

// ===========================================================================
// Comprehensive, realistic IETM project: TFX-1000 Integrated Technical Manual
// Full hierarchy: User Handbook, System, Subsystems, Operational & Maintenance
// manuals, Technical Documents, Approvals & Certificates + Glossary.
// Demonstrates text, drawings (SVG), video, PDF documents, IPC and fault iso.
// ===========================================================================
async function comprehensiveSeed(adminId: string) {
  const code = 'PM-TFX-1000-00001-00';
  const pub = await prisma.publication.upsert({
    where: { code },
    update: {},
    create: {
      code,
      title: 'TFX-1000 Integrated Technical Manual',
      description:
        'Complete interactive electronic technical manual for the TFX-1000 platform — handbook, system & subsystem descriptions, operation, maintenance, technical documents, approvals and glossary.',
      modelIdent: 'TFX1000',
      issueNumber: '001',
      status: PublicationStatus.PUBLISHED,
      security: SecurityClass.UNCLASSIFIED,
      applicability: 'TFX-1000 all configurations, S/N 0001 and subsequent',
      createdById: adminId,
    },
  });

  // ---- Media assets (drawings as SVG, plus generated PDFs + a sample video) ----
  const media = async (
    id: string,
    file: string,
    type: MediaType,
    title: string,
    mime: string,
    url?: string,
  ) =>
    prisma.mediaAsset.upsert({
      where: { id },
      update: { url: url ?? `/uploads/${file}`, title, type, mimeType: mime },
      create: {
        id,
        filename: file,
        originalName: file,
        mimeType: mime,
        size: 0,
        url: url ?? `/uploads/${file}`,
        type,
        title,
        uploadedById: adminId,
      },
    });

  // write the two PDFs to the uploads dir
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(UPLOAD_DIR, 'seed-certificate.pdf'),
    makePdf('TFX-1000 Certificate of Conformance', [
      'Manufacturer: TechFLUENT Solutions Pvt Ltd',
      'Product: TFX-1000 Integrated Platform',
      'This certifies that the equipment conforms to the applicable',
      'design, safety and quality standards as of the issue date.',
      '',
      'Authorised signatory: Quality Assurance Department',
      'Document ref: TFX-CoC-0001   Issue: 001',
    ]),
  );
  fs.writeFileSync(
    path.join(UPLOAD_DIR, 'seed-techspec.pdf'),
    makePdf('TFX-1000 Technical Specification Datasheet', [
      'Continuous power output: 90 kVA',
      'DC bus: 28 VDC nominal (1500 A peak)',
      'AC output: 115/200 VAC, 400 Hz, 3-phase',
      'Operating temperature: -32 C to +52 C',
      'Hydraulic pressure: 207 bar (3000 psi)',
      'Mass (dry): 1480 kg',
      'Communications: MIL-STD-1553 / Ethernet',
    ]),
  );
  fs.writeFileSync(
    path.join(UPLOAD_DIR, 'seed-operator-manual.pdf'),
    makePdf('TFX-1000 Operator Manual', [
      'Section 1  Safety summary and warnings',
      'Section 2  Controls and indicators',
      'Section 3  Pre-start checks',
      'Section 4  Starting and stopping the unit',
      'Section 5  Normal operating procedures',
      'Section 6  Emergency procedures',
      'Section 7  Operator-level troubleshooting',
      '',
      'Issue 001  -  TechFLUENT Solutions Pvt Ltd',
    ]),
  );
  fs.writeFileSync(
    path.join(UPLOAD_DIR, 'seed-maintenance-manual.pdf'),
    makePdf('TFX-1000 Maintenance Manual', [
      'Chapter 1  Scheduled servicing tables',
      'Chapter 2  Lubrication chart',
      'Chapter 3  Removal and installation',
      'Chapter 4  Fault isolation procedures',
      'Chapter 5  Torque values and consumables',
      'Chapter 6  Special tools',
      '',
      'WARNING: De-energise and depressurise before any servicing.',
    ]),
  );
  fs.writeFileSync(
    path.join(UPLOAD_DIR, 'seed-installation-guide.pdf'),
    makePdf('TFX-1000 Installation Guide', [
      'Step 1  Site preparation and foundation',
      'Step 2  Lifting and positioning',
      'Step 3  Electrical connections (see wiring diagram)',
      'Step 4  Hydraulic connections',
      'Step 5  Commissioning checklist',
      'Step 6  Acceptance test',
    ]),
  );
  fs.writeFileSync(
    path.join(UPLOAD_DIR, 'seed-safety-datasheet.pdf'),
    makePdf('TFX-1000 Safety Data Summary', [
      'Hazard: High voltage (115/200 VAC, 28 VDC).',
      'Hazard: High-pressure hydraulic fluid (207 bar).',
      'Hazard: Hot surfaces during and after operation.',
      'PPE: Insulated gloves, eye protection, hearing protection.',
      'First aid: See site emergency procedures.',
      'Lock-out / tag-out required before servicing.',
    ]),
  );

  const mSys = await media('seed-m-sysdiag', 'seed-system-diagram.svg', MediaType.IMAGE, 'System Architecture Diagram', 'image/svg+xml');
  const mHyd = await media('seed-m-hyd', 'seed-hydraulic-subsystem.svg', MediaType.IMAGE, 'Hydraulic Subsystem Schematic', 'image/svg+xml');
  const mPump = await media('seed-m-pump', 'seed-pump-exploded.svg', MediaType.IMAGE, 'Pump Exploded View', 'image/svg+xml');
  const mPanel = await media('seed-m-panel', 'seed-control-panel.svg', MediaType.IMAGE, 'Control Panel Layout', 'image/svg+xml');
  const mWiring = await media('seed-m-wiring', 'seed-electrical-wiring.svg', MediaType.IMAGE, 'Electrical Wiring Diagram', 'image/svg+xml');
  const mCtrl = await media('seed-m-ctrl', 'seed-control-arch.svg', MediaType.IMAGE, 'Control Software Architecture', 'image/svg+xml');
  const mMaintPts = await media('seed-m-maintpts', 'seed-maintenance-points.svg', MediaType.IMAGE, 'Maintenance Points', 'image/svg+xml');
  const mCert = await media('seed-m-cert', 'seed-certificate.pdf', MediaType.PDF, 'Certificate of Conformance', 'application/pdf');
  const mSpec = await media('seed-m-spec', 'seed-techspec.pdf', MediaType.PDF, 'Technical Specification', 'application/pdf');
  const mOpMan = await media('seed-m-opman', 'seed-operator-manual.pdf', MediaType.PDF, 'Operator Manual', 'application/pdf');
  const mMaintMan = await media('seed-m-maintman', 'seed-maintenance-manual.pdf', MediaType.PDF, 'Maintenance Manual', 'application/pdf');
  const mInstall = await media('seed-m-install', 'seed-installation-guide.pdf', MediaType.PDF, 'Installation Guide', 'application/pdf');
  const mSafety = await media('seed-m-safety', 'seed-safety-datasheet.pdf', MediaType.PDF, 'Safety Data Summary', 'application/pdf');
  for (const file of ['big-buck-bunny.mp4', 'startup-demo.mp4', 'maintenance-demo.mp4']) {
    const source = path.join(__dirname, '..', 'src', 'media', 'samples', file);
    if (fs.existsSync(source)) fs.copyFileSync(source, path.join(UPLOAD_DIR, file));
  }

  const mVideo = await media(
    'seed-m-video',
    'big-buck-bunny.mp4',
    MediaType.VIDEO,
    'System Overview Video',
    'video/mp4',
  );
  const mVideoStart = await media(
    'seed-m-video-start',
    'startup-demo.mp4',
    MediaType.VIDEO,
    'Startup Procedure Demonstration',
    'video/mp4',
  );
  const mVideoMaint = await media(
    'seed-m-video-maint',
    'maintenance-demo.mp4',
    MediaType.VIDEO,
    'Filter Replacement Demonstration',
    'video/mp4',
  );

  let order = 0;
  const make = async (args: {
    dmc: string;
    title: string;
    type?: DataModuleType;
    parentId?: string | null;
    content?: any[];
    mediaIds?: string[];
  }) => {
    const content = args.content ?? [];
    const dm = await prisma.dataModule.upsert({
      where: { dmc: args.dmc },
      update: { title: args.title, content, contentText: flatten(content), type: args.type ?? DataModuleType.DESCRIPTIVE },
      create: {
        dmc: args.dmc,
        title: args.title,
        type: args.type ?? DataModuleType.DESCRIPTIVE,
        status: DataModuleStatus.PUBLISHED,
        publicationId: pub.id,
        parentId: args.parentId ?? null,
        orderIndex: order++,
        content,
        contentText: flatten(content),
      },
    });
    // link media to module so figures/videos/docs resolve
    for (const mid of args.mediaIds ?? []) {
      await prisma.mediaAsset.update({ where: { id: mid }, data: { dataModuleId: dm.id } }).catch(() => {});
    }
    return dm;
  };

  // 1. USER HANDBOOK
  const cHandbook = await make({ dmc: 'TFX-A-01-00-00-00A-040A-D', title: '1. User Handbook', type: DataModuleType.CONTAINER });
  await make({
    dmc: 'TFX-A-01-10-00-00A-040A-D',
    title: '1.1 Introduction & Safety',
    parentId: cHandbook.id,
    mediaIds: [mSafety.id],
    content: [
      { id: '1', type: 'heading', level: 2, text: 'Introduction' },
      { id: '2', type: 'paragraph', text: 'The TFX-1000 is an integrated power and control platform. This handbook orients new operators and summarises essential safety information before operation.' },
      { id: '3', type: 'warning', text: 'High voltage and high-pressure hydraulics are present. Only trained, authorised personnel may operate or service this equipment.' },
      { id: '4', type: 'caution', text: 'Always connect the protective earth before applying power.' },
      { id: '5', type: 'note', text: 'Keep this electronic manual accessible at the operating station at all times.' },
      { id: '6', type: 'list', ordered: false, items: ['Read all safety summaries', 'Verify training currency', 'Confirm PPE is worn', 'Check work area is clear'] },
      { id: '7', type: 'document', mediaId: mSafety.id, url: mSafety.url, name: 'TFX-1000 Safety Data Summary.pdf', caption: 'Safety data summary (PDF)' },
    ],
  });
  await make({
    dmc: 'TFX-A-01-20-00-00A-520A-T',
    title: '1.2 Getting Started',
    type: DataModuleType.PROCEDURAL,
    parentId: cHandbook.id,
    mediaIds: [mPanel.id, mInstall.id],
    content: [
      { id: '1', type: 'heading', level: 2, text: 'First-time setup' },
      { id: '2', type: 'figure', mediaId: mPanel.id, caption: 'Figure - Operator control panel' },
      { id: '3', type: 'procedure', steps: [
        { text: 'Position the unit on a level, ventilated surface.' },
        { text: 'Connect protective earth and supply cables.' },
        { text: 'Power on the MASTER switch and observe the status display.' },
        { text: 'Run the built-in self test using the TEST button.' },
      ] },
      { id: '4', type: 'document', mediaId: mInstall.id, url: mInstall.url, name: 'TFX-1000 Installation Guide.pdf', caption: 'Full installation guide (PDF)' },
    ],
  });

  // 2. FULL SYSTEM
  const cSystem = await make({ dmc: 'TFX-A-02-00-00-00A-040A-D', title: '2. Full System Description', type: DataModuleType.CONTAINER });
  await make({
    dmc: 'TFX-A-02-10-00-00A-040A-D',
    title: '2.1 System Architecture',
    parentId: cSystem.id,
    mediaIds: [mSys.id, mVideo.id],
    content: [
      { id: '1', type: 'heading', level: 2, text: 'System Architecture' },
      { id: '2', type: 'paragraph', text: 'The platform comprises six major assemblies interconnected by a redundant data bus and a regulated power distribution network.' },
      { id: '3', type: 'figure', mediaId: mSys.id, caption: 'Figure 1 — Top-level system block diagram' },
      { id: '4', type: 'heading', level: 2, text: 'System overview video' },
      { id: '5', type: 'video', mediaId: mVideo.id, url: mVideo.url, caption: 'Animated walkthrough of the TFX-1000 architecture' },
    ],
  });

  // 3. SUBSYSTEMS
  const cSubs = await make({ dmc: 'TFX-A-03-00-00-00A-040A-D', title: '3. Subsystems', type: DataModuleType.CONTAINER });
  await make({
    dmc: 'TFX-A-03-10-00-00A-040A-D',
    title: '3.1 Hydraulic Subsystem',
    parentId: cSubs.id,
    mediaIds: [mHyd.id],
    content: [
      { id: '1', type: 'heading', level: 2, text: 'Hydraulic Subsystem' },
      { id: '2', type: 'paragraph', text: 'The hydraulic subsystem supplies regulated pressure to the actuators via a variable-displacement pump and a proportional control valve.' },
      { id: '3', type: 'figure', mediaId: mHyd.id, caption: 'Figure 2 — Hydraulic circuit schematic' },
      { id: '4', type: 'table', headers: ['Parameter', 'Value'], rows: [['Nominal pressure', '207 bar'], ['Flow rate', '45 L/min'], ['Reservoir', '20 L']] },
    ],
  });
  await make({
    dmc: 'TFX-A-03-20-00-00A-040A-D',
    title: '3.2 Electrical Subsystem',
    parentId: cSubs.id,
    mediaIds: [mWiring.id],
    content: [
      { id: '1', type: 'heading', level: 2, text: 'Electrical Subsystem' },
      { id: '2', type: 'paragraph', text: 'Provides 28 VDC and 115/200 VAC 400 Hz outputs with overcurrent and ground-fault protection.' },
      { id: '3', type: 'caution', text: 'Do not exceed the rated load on any single output channel.' },
      { id: '4', type: 'figure', mediaId: mWiring.id, caption: 'Figure 5 - Power distribution and signal harness' },
    ],
  });
  await make({
    dmc: 'TFX-A-03-30-00-00A-040A-D',
    title: '3.3 Control & Software',
    parentId: cSubs.id,
    mediaIds: [mCtrl.id],
    content: [
      { id: '1', type: 'heading', level: 2, text: 'Control & Software' },
      { id: '2', type: 'paragraph', text: 'The electronic control unit runs the supervisory software, manages built-in test, and exposes telemetry over the data bus.' },
      { id: '3', type: 'figure', mediaId: mCtrl.id, caption: 'Figure 6 - Software module decomposition' },
    ],
  });

  // 4. OPERATIONAL MANUAL
  const cOps = await make({ dmc: 'TFX-A-04-00-00-00A-040A-D', title: '4. Operational Manual', type: DataModuleType.CONTAINER });
  await make({
    dmc: 'TFX-A-04-10-00-00A-520A-T', title: '4.1 Startup Procedure', type: DataModuleType.PROCEDURAL, parentId: cOps.id,
    mediaIds: [mVideoStart.id],
    content: [
      { id: '1', type: 'heading', level: 2, text: 'Startup Procedure' },
      { id: '2', type: 'caution', text: 'Ensure all output breakers are OFF before starting.' },
      { id: '3', type: 'procedure', steps: [
        { text: 'Set MASTER switch to ON.' },
        { text: 'Wait for self-test to pass (green indicator).' },
        { text: 'Press START and allow warm-up for 3 minutes.' },
        { text: 'Enable output channels as required.' },
      ] },
      { id: '4', type: 'heading', level: 2, text: 'Demonstration' },
      { id: '5', type: 'video', mediaId: mVideoStart.id, url: mVideoStart.url, caption: 'Startup procedure demonstration' },
    ],
  });
  await make({
    dmc: 'TFX-A-04-20-00-00A-520A-T', title: '4.2 Normal Operation', type: DataModuleType.PROCEDURAL, parentId: cOps.id,
    mediaIds: [mOpMan.id],
    content: [
      { id: '1', type: 'heading', level: 2, text: 'Normal Operation' },
      { id: '2', type: 'paragraph', text: 'Monitor the status display during operation. Parameters outside the green band require investigation.' },
      { id: '3', type: 'document', mediaId: mOpMan.id, url: mOpMan.url, name: 'TFX-1000 Operator Manual.pdf', caption: 'Operator manual (PDF)' },
    ],
  });
  await make({
    dmc: 'TFX-A-04-30-00-00A-520A-T', title: '4.3 Emergency Shutdown', type: DataModuleType.PROCEDURAL, parentId: cOps.id,
    content: [
      { id: '1', type: 'heading', level: 2, text: 'Emergency Shutdown' },
      { id: '2', type: 'warning', text: 'In an emergency, strike the red STOP button immediately, then isolate power at the MASTER switch.' },
      { id: '3', type: 'procedure', steps: [{ text: 'Press emergency STOP.' }, { text: 'Set MASTER to OFF.' }, { text: 'Notify maintenance.' }] },
    ],
  });

  // 5. MAINTENANCE MANUAL
  const cMaint = await make({ dmc: 'TFX-A-05-00-00-00A-040A-D', title: '5. Maintenance Manual', type: DataModuleType.CONTAINER });
  await make({
    dmc: 'TFX-A-05-10-00-00A-630A-S', title: '5.1 Scheduled Maintenance', type: DataModuleType.PROCESS, parentId: cMaint.id,
    mediaIds: [mMaintPts.id, mMaintMan.id, mVideoMaint.id],
    content: [
      { id: '1', type: 'heading', level: 2, text: 'Scheduled Maintenance' },
      { id: '2', type: 'table', headers: ['Interval', 'Task'], rows: [['Daily', 'Visual inspection'], ['250 h', 'Replace oil filter'], ['500 h', 'Replace fuel filter'], ['1000 h', 'Hydraulic fluid change']] },
      { id: '3', type: 'figure', mediaId: mMaintPts.id, caption: 'Figure 7 - Maintenance access points' },
      { id: '4', type: 'video', mediaId: mVideoMaint.id, url: mVideoMaint.url, caption: 'Oil filter replacement demonstration' },
      { id: '5', type: 'document', mediaId: mMaintMan.id, url: mMaintMan.url, name: 'TFX-1000 Maintenance Manual.pdf', caption: 'Complete maintenance manual (PDF)' },
    ],
  });
  const faultDm = await make({
    dmc: 'TFX-A-05-20-00-00A-420A-F', title: '5.2 Fault Isolation', type: DataModuleType.FAULT, parentId: cMaint.id,
    content: [
      { id: '1', type: 'heading', level: 2, text: 'Fault Isolation — No Hydraulic Pressure' },
      { id: '2', type: 'paragraph', text: 'Use the interactive procedure below to isolate a loss-of-pressure condition.' },
    ],
  });
  const ipcDm = await make({
    dmc: 'TFX-A-05-30-00-00A-941A-P', title: '5.3 Illustrated Parts Catalog', type: DataModuleType.IPC, parentId: cMaint.id,
    mediaIds: [mPump.id],
    content: [
      { id: '1', type: 'heading', level: 2, text: 'Illustrated Parts Catalog — Hydraulic Pump' },
      { id: '2', type: 'paragraph', text: 'Select a callout on the drawing to view part details.' },
    ],
  });

  // 6. TECHNICAL DOCUMENTS
  const cTech = await make({ dmc: 'TFX-A-06-00-00-00A-040A-D', title: '6. Technical Documents', type: DataModuleType.CONTAINER });
  await make({
    dmc: 'TFX-A-06-10-00-00A-040A-D', title: '6.1 Specifications', parentId: cTech.id, mediaIds: [mSpec.id],
    content: [
      { id: '1', type: 'heading', level: 2, text: 'Technical Specifications' },
      { id: '2', type: 'paragraph', text: 'The full datasheet is attached below as a PDF document.' },
      { id: '3', type: 'document', mediaId: mSpec.id, url: mSpec.url, name: 'TFX-1000 Technical Specification.pdf', caption: 'Technical Specification Datasheet' },
    ],
  });

  // 7. APPROVALS & CERTIFICATES
  const cAppr = await make({ dmc: 'TFX-A-07-00-00-00A-040A-D', title: '7. Approvals & Certificates', type: DataModuleType.CONTAINER });
  await make({
    dmc: 'TFX-A-07-10-00-00A-040A-D', title: '7.1 Certificate of Conformance', parentId: cAppr.id, mediaIds: [mCert.id],
    content: [
      { id: '1', type: 'heading', level: 2, text: 'Certificate of Conformance' },
      { id: '2', type: 'paragraph', text: 'This equipment is supplied with the certificate of conformance shown below.' },
      { id: '3', type: 'document', mediaId: mCert.id, url: mCert.url, name: 'Certificate of Conformance.pdf', caption: 'Certificate of Conformance (PDF)' },
    ],
  });

  // ---- IPC figure + items (hotspots over the exploded pump drawing) ----
  const partDefs = [
    { n: '1', pn: 'TFX-HYD-SHAFT', name: 'Drive Shaft', x: 22, y: 24, desc: 'Hardened steel input shaft transmitting drive torque from the motor coupling to the impeller. Inspect splines for wear at each overhaul.' },
    { n: '2', pn: 'TFX-HYD-SEAL', name: 'Shaft Seal', x: 38, y: 24, desc: 'Mechanical face seal preventing hydraulic fluid leakage along the drive shaft. Replace whenever the pump is disassembled.' },
    { n: '3', pn: 'TFX-HYD-IMP', name: 'Impeller', x: 56, y: 20, desc: 'Precision-balanced impeller that generates flow and pressure. Check vanes for erosion and cavitation damage.' },
    { n: '4', pn: 'TFX-HYD-HSG', name: 'Pump Housing', x: 65, y: 24, desc: 'Cast aluminium housing containing the rotating assembly and providing the inlet/outlet ports.' },
    { n: '5', pn: 'TFX-HYD-COVER', name: 'End Cover', x: 80, y: 24, desc: 'Bolted end cover sealing the housing and retaining the bearing pack. Torque bolts to specification in a star pattern.' },
  ];
  const existingFig = await prisma.ipcFigure.findFirst({ where: { dataModuleId: ipcDm.id } });
  const seededParts: Record<string, string> = {};
  for (const p of partDefs) {
    const part = await prisma.part.upsert({
      where: { partNumber: p.pn },
      update: { description: p.desc, name: p.name },
      create: {
        partNumber: p.pn,
        name: p.name,
        description: p.desc,
        manufacturer: 'TechFLUENT',
        nsn: '4320-01-' + Math.floor(100000 + Math.random() * 899999),
      },
    });
    seededParts[p.pn] = part.id;
  }
  if (!existingFig) {
    const fig = await prisma.ipcFigure.create({
      data: { dataModuleId: ipcDm.id, figureNumber: 'FIG-1', title: 'Hydraulic Pump Assembly', mediaId: mPump.id, orderIndex: 0 },
    });
    for (const p of partDefs) {
      await prisma.ipcItem.create({
        data: { figureId: fig.id, itemNumber: p.n, partId: seededParts[p.pn], quantity: 1, hotspotX: p.x, hotspotY: p.y },
      });
    }
  }

  // ---- Interactive 2D part-location markers on the exploded pump drawing ----
  if ((await prisma.mediaMarker.count({ where: { mediaId: mPump.id } })) === 0) {
    let oi = 0;
    for (const p of partDefs) {
      await prisma.mediaMarker.create({
        data: { mediaId: mPump.id, label: p.n, x: p.x, y: p.y, partId: seededParts[p.pn], orderIndex: oi++ },
      });
    }
  }

  // ---- Interactive 3D model with annotated part locations ----
  const mModel = await media(
    'seed-m-model3d',
    'astronaut.glb',
    MediaType.MODEL3D,
    'Suit Assembly — 3D Model (Sample)',
    'model/gltf-binary',
  );
  // Attach the sample 3D model to the publication via the IPC data module so it
  // appears under the Drawings tab in the publication viewer for testing.
  await prisma.mediaAsset
    .update({ where: { id: mModel.id }, data: { dataModuleId: ipcDm.id } })
    .catch(() => {});
  if ((await prisma.mediaMarker.count({ where: { mediaId: mModel.id } })) === 0) {
    const model3dParts = [
      { n: '1', pn: 'EVA-HELM-01', name: 'Pressure Helmet', pos: '0 1.83 0.13', nrm: '0 0.4 1', desc: 'Polycarbonate pressure helmet with anti-fog visor and integrated comms. Inspect the visor seal before every EVA.' },
      { n: '2', pn: 'EVA-PLSS-02', name: 'Life Support Backpack', pos: '0 1.25 -0.22', nrm: '0 0 -1', desc: 'Primary Life Support System (PLSS) providing oxygen, CO2 scrubbing and thermal control. Service cartridges per schedule.' },
      { n: '3', pn: 'EVA-GLOV-03', name: 'EVA Glove (RH)', pos: '0.28 0.95 0.12', nrm: '1 0 0.3', desc: 'Multi-layer pressure glove with reinforced fingertips for tool handling. Check for abrasion after each use.' },
      { n: '4', pn: 'EVA-BOOT-04', name: 'Integrated Boot', pos: '0.1 0.06 0.12', nrm: '0 0 1', desc: 'Insulated EVA boot bonded to the suit leg assembly. Inspect sole and ankle joint for cracking.' },
    ];
    let oi = 0;
    for (const p of model3dParts) {
      const part = await prisma.part.upsert({
        where: { partNumber: p.pn },
        update: { description: p.desc, name: p.name },
        create: { partNumber: p.pn, name: p.name, description: p.desc, manufacturer: 'TechFLUENT' },
      });
      await prisma.mediaMarker.create({
        data: {
          mediaId: mModel.id,
          label: p.n,
          position3d: p.pos,
          normal3d: p.nrm,
          partId: part.id,
          orderIndex: oi++,
        },
      });
    }
  }

  // ---- Interactive fault isolation graph ----
  if (!(await prisma.fault.findUnique({ where: { code: 'TFX-FI-NOPRESS' } }))) {
    const fault = await prisma.fault.create({
      data: { dataModuleId: faultDm.id, code: 'TFX-FI-NOPRESS', title: 'No Hydraulic Pressure', description: 'Isolate loss of hydraulic pressure.' },
    });
    const s = async (kind: FaultStepKind, text: string, detail?: string) =>
      prisma.faultStep.create({ data: { faultId: fault.id, kind, text, detail } });
    const q1 = await s(FaultStepKind.QUESTION, 'Is the reservoir fluid level within the green band?');
    const a1 = await s(FaultStepKind.ACTION, 'Top up hydraulic fluid to the correct level and re-test.');
    const q2 = await s(FaultStepKind.QUESTION, 'Does the pump run when commanded?');
    const cFilter = await s(FaultStepKind.CAUSE, 'Clogged suction filter — replace filter element (P/N TFX-HYD-FLT).');
    const cPump = await s(FaultStepKind.CAUSE, 'Pump failure — overhaul or replace the hydraulic pump assembly.');
    const end = await s(FaultStepKind.END, 'Pressure restored. Return to service and record the action.');
    await prisma.fault.update({ where: { id: fault.id }, data: { startStepId: q1.id } });
    const t = (fromId: string, toId: string, label: string, orderIndex = 0) =>
      prisma.faultTransition.create({ data: { fromId, toId, label, orderIndex } });
    await t(q1.id, q2.id, 'Yes', 0);
    await t(q1.id, a1.id, 'No', 1);
    await t(a1.id, end.id, 'Re-tested OK', 0);
    await t(q2.id, cFilter.id, 'Yes', 0);
    await t(q2.id, cPump.id, 'No', 1);
    await t(cFilter.id, end.id, 'Filter replaced', 0);
    await t(cPump.id, end.id, 'Pump replaced', 0);
  }

  // ---- Glossary ----
  const terms = [
    { term: 'IETM', abbreviation: 'IETM', definition: 'Interactive Electronic Technical Manual — a digitally delivered, navigable technical publication.' },
    { term: 'Data Module', abbreviation: 'DM', definition: 'The smallest self-contained, reusable unit of technical information, identified by a Data Module Code (DMC).' },
    { term: 'IPC', abbreviation: 'IPC', definition: 'Illustrated Parts Catalog — figures with callouts linked to a parts list.' },
    { term: 'Fault Isolation', definition: 'A structured troubleshooting procedure used to identify the root cause of a fault.' },
    { term: 'NSN', abbreviation: 'NSN', definition: 'NATO Stock Number — a 13-digit code identifying a standardized item of supply.' },
    { term: 'CAGE Code', abbreviation: 'CAGE', definition: 'Commercial and Government Entity code identifying a supplier or manufacturer.' },
    { term: 'BIT', abbreviation: 'BIT', definition: 'Built-In Test — automated self-diagnostic capability of the equipment.' },
    { term: 'ECU', abbreviation: 'ECU', definition: 'Electronic Control Unit — the main supervisory processor of the platform.' },
  ];
  for (const t of terms) {
    await prisma.glossaryTerm.upsert({
      where: { publicationId_term: { publicationId: pub.id, term: t.term } },
      update: { definition: t.definition, abbreviation: t.abbreviation },
      create: { publicationId: pub.id, term: t.term, abbreviation: t.abbreviation, definition: t.definition },
    });
  }

  await prisma.appConfig.upsert({
    where: { id: 'default' },
    update: {},
    create: { id: 'default', data: DEFAULT_SETTINGS as unknown as Prisma.InputJsonValue },
  });

  console.log('  + TFX-1000 comprehensive project seeded (hierarchy, drawings, video, PDFs, IPC, glossary)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
