-- AlterTable
ALTER TABLE `Boat` ADD COLUMN `bowCover` TEXT NULL,
    ADD COLUMN `exteriorOther` TEXT NULL,
    ADD COLUMN `navigationEquipment` TEXT NULL,
    ADD COLUMN `saloonOther` TEXT NULL,
    ADD COLUMN `sternCover` TEXT NULL;

-- AlterTable
ALTER TABLE `Seller` MODIFY `passwordResetToken` VARCHAR(191) NULL;
