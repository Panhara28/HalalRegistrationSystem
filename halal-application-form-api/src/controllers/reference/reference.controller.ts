import { Request, Response } from "express";
import ProvinceModel from "../../models/province.model";
import DistrictModel from "../../models/district.model";
import CommuneModel from "../../models/commune.model";
import VillageModel from "../../models/village.model";
import NationalityModel from "../../models/nationality.model";
import CommonUtil from "../../utils/common";

export const getProvinces = async (_req: Request, res: Response) => {
  const data = await ProvinceModel.find().sort({ code: 1 }).lean();
  return CommonUtil.success(res, "Success", data);
};

export const getDistricts = async (req: Request, res: Response) => {
  const provinceCode = (req.query.province_code as string) || req.params.province_code;
  if (!provinceCode) return CommonUtil.success(res, "Success", []);
  const data = await DistrictModel.find({ parent_code: provinceCode }).sort({ code: 1 }).lean();
  return CommonUtil.success(res, "Success", data);
};

export const getCommunes = async (req: Request, res: Response) => {
  const districtCode = (req.query.district_code as string) || req.params.district_code;
  if (!districtCode) return CommonUtil.success(res, "Success", []);
  const data = await CommuneModel.find({ parent_code: districtCode }).sort({ code: 1 }).lean();
  return CommonUtil.success(res, "Success", data);
};

export const getVillages = async (req: Request, res: Response) => {
  const communeCode = (req.query.commune_code as string) || req.params.commune_code;
  if (!communeCode) return CommonUtil.success(res, "Success", []);
  const data = await VillageModel.find({ parent_code: communeCode }).sort({ code: 1 }).lean();
  return CommonUtil.success(res, "Success", data);
};

export const getNationalities = async (_req: Request, res: Response) => {
  const data = await NationalityModel.find().sort({ code: 1 }).lean();
  return CommonUtil.success(res, "Success", data);
};
