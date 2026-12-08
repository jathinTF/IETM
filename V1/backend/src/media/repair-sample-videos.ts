import { copyFileSync, existsSync, mkdirSync, statSync } from 'fs';
import { join } from 'path';
import { MediaType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** Sample clips that used to be loaded from a public bucket which now denies access. */
const SAMPLES = [
  {
    remote: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    file: 'big-buck-bunny.mp4',
  },
  {
    remote: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    file: 'startup-demo.mp4',
  },
  {
    remote: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    file: 'maintenance-demo.mp4',
  },
  {
    remote: 'https://modelviewer.dev/shared-assets/models/Astronaut.glb',
    file: 'astronaut.glb',
  },
];

/**
 * Copy the bundled sample videos into the upload folder and point existing
 * library rows at those local files. The old remote URLs no longer play.
 */
export async function repairSampleVideos(prisma: PrismaService, uploadDir: string) {
  const samplesDir = join(__dirname, 'samples');
  if (!existsSync(uploadDir)) mkdirSync(uploadDir, { recursive: true });

  const installed: { remote: string; local: string }[] = [];
  for (const item of SAMPLES) {
    const target = join(uploadDir, item.file);
    const source = join(samplesDir, item.file);
    if (existsSync(source)) {
      const sourceSize = statSync(source).size;
      if (!existsSync(target) || statSync(target).size < sourceSize) {
        copyFileSync(source, target);
      }
    }
    if (!existsSync(target)) continue;
    const local = `/uploads/${item.file}`;
    installed.push({ remote: item.remote, local });
    const model = item.file.endsWith('.glb');
    await prisma.mediaAsset.updateMany({
      where: {
        OR: [{ url: item.remote }, { filename: item.file, url: { startsWith: 'http' } }],
      },
      data: {
        url: local,
        filename: item.file,
        mimeType: model ? 'model/gltf-binary' : 'video/mp4',
        type: model ? MediaType.MODEL3D : MediaType.VIDEO,
      },
    });
  }
  if (!installed.length) return;

  const rows = await prisma.$queryRaw<Array<{ id: string; content: Prisma.JsonValue }>>`
    SELECT id, content FROM "DataModule"
    WHERE content::text LIKE '%commondatastorage.googleapis.com/gtv-videos-bucket%'
       OR content::text LIKE '%modelviewer.dev/shared-assets%'
  `;
  for (const row of rows) {
    let text = JSON.stringify(row.content ?? null);
    for (const item of installed) {
      const aliases = [item.remote, item.remote.replace('https://', 'http://')];
      if (item.remote.includes('commondatastorage.googleapis.com')) {
        aliases.push(item.remote.replace('commondatastorage.googleapis.com', 'storage.googleapis.com'));
      }
      for (const alias of aliases) text = text.split(alias).join(item.local);
    }
    if (text === JSON.stringify(row.content ?? null)) continue;
    await prisma.dataModule.update({
      where: { id: row.id },
      data: { content: JSON.parse(text) },
    });
  }
}
