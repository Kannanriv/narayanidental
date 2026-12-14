-- Instagram reels shown on the home page
ALTER TABLE "ClinicSettings" ADD COLUMN "instagramReels" TEXT[] DEFAULT ARRAY[]::TEXT[];
