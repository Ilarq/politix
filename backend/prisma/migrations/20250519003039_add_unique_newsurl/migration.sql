/*
  Warnings:

  - A unique constraint covering the columns `[newsUrl]` on the table `Post` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "Post_newsUrl_key" ON "Post"("newsUrl");
