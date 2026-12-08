import { Module } from '@nestjs/common';
import { BookmarksController } from './bookmarks.controller';
import { AnnotationsController } from './annotations.controller';

@Module({
  controllers: [BookmarksController, AnnotationsController],
})
export class CollaborationModule {}
