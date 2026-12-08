import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { basename, extname, isAbsolute, join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { PrismaService } from './prisma/prisma.service';
import { repairSampleVideos } from './media/repair-sample-videos';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const configuredDir = process.env.UPLOAD_DIR || './uploads';
  // An absolute UPLOAD_DIR must be used as-is. path.join(cwd, absolute) builds a
  // path that does not exist, so manuals and drawings return 404.
  const uploadDir = isAbsolute(configuredDir) ? configuredDir : join(process.cwd(), configuredDir);
  if (!existsSync(uploadDir)) {
    mkdirSync(uploadDir, { recursive: true });
  }
  await repairSampleVideos(app.get(PrismaService), uploadDir);

  app.setGlobalPrefix('api');
  app.enableCors({
    origin: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(','),
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // Serve uploaded media inline. PDFs and videos otherwise arrive as a
  // download (or with a generic type), so the library viewer cannot open them.
  const inlineTypes: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.mp4': 'video/mp4',
    '.m4v': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
    '.ogv': 'video/ogg',
    '.avi': 'video/x-msvideo',
    '.mkv': 'video/x-matroska',
  };
  app.useStaticAssets(uploadDir, {
    prefix: '/uploads/',
    setHeaders: (res, filePath) => {
      const type = inlineTypes[extname(filePath).toLowerCase()];
      if (!type) return;
      const name = basename(filePath).replace(/["\r\n]/g, '');
      res.setHeader('Content-Type', type);
      res.setHeader('Content-Disposition', `inline; filename="${name}"`);
      res.setHeader('Accept-Ranges', 'bytes');
    },
  });

  const config = new DocumentBuilder()
    .setTitle('IETM API')
    .setDescription('Interactive Electronic Technical Manual platform API')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || '0.0.0.0';
  await app.listen(port, host);
  // eslint-disable-next-line no-console
  console.log(`IETM API running on http://${host}:${port}/api  (docs: /api/docs)`);
}
bootstrap();
