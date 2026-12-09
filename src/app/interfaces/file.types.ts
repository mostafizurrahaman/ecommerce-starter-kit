import type { TMulterFile } from "./multer.types";

export interface ICategoryFiles {
  categoryImage: TMulterFile[];
  ogImage: TMulterFile[];
}

export interface IBrandFiles {
  brandImage: TMulterFile[];
  ogImage: TMulterFile[];
}

export interface IProductFiles {
  thumbnailImage?: TMulterFile[];
  ogImage?: TMulterFile[];
}
