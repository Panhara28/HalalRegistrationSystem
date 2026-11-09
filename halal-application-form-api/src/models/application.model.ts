import { Document, model, Schema, Types } from "mongoose";
import { APP_STATUS } from "../utils/constants";

// Field names mirror ApplicationInput/ApplicationAddressInput/
// ApplicationManagerInput in the external app's src/lib/domain-api.ts 1:1.
const AddressSchema = new Schema(
  {
    country_code: { type: String, default: null },
    house_number: { type: String, default: null },
    street_number: { type: String, default: null },
    village_code: { type: String, default: null },
    commune_code: { type: String, default: null },
    district_code: { type: String, default: null },
    province_code: { type: String, default: null },
    foreign_address: { type: String, default: null },
  },
  { _id: false },
);

const ContactSchema = new Schema(
  {
    email: { type: String, default: null },
    mobile_phone: { type: String, default: null },
    telephone: { type: String, default: null },
  },
  { _id: false },
);

const FileRefSchema = new Schema(
  {
    _id: { type: Schema.Types.ObjectId, ref: "files" },
    key: { type: String },
    filename: { type: String },
    original_name: { type: String },
  },
  { _id: false },
);

const ManagerSchema = new Schema(
  {
    first_name_kh: { type: String, default: null },
    last_name_kh: { type: String, default: null },
    first_name_en: { type: String, default: null },
    last_name_en: { type: String, default: null },
    dob: { type: String, default: null },
    nationality_code: { type: String, default: null },
    gender: { type: String, default: null },
    id_card: { type: String, default: null },
    issued_date: { type: String, default: null },
    expired_date: { type: String, default: null },
    address: { type: AddressSchema, default: () => ({}) },
    contact: { type: ContactSchema, default: () => ({}) },
    id_docs: { type: [FileRefSchema], default: [] },
    photo_doc: { type: FileRefSchema, default: null },
  },
  { _id: false },
);

const BusinessActivitySchema = new Schema(
  {
    business_objective_code: { type: String },
    business_activity_code: { type: String },
    description: { type: String },
    is_main: { type: Boolean, default: false },
  },
  { _id: false },
);

export interface IApplicationAddress {
  country_code: string | null;
  house_number: string | null;
  street_number: string | null;
  village_code: string | null;
  commune_code: string | null;
  district_code: string | null;
  province_code: string | null;
  foreign_address: string | null;
}

export interface IApplicationContact {
  email: string | null;
  mobile_phone: string | null;
  telephone: string | null;
}

export interface IFileRef {
  _id?: Types.ObjectId;
  key?: string;
  filename?: string;
  original_name?: string;
}

export interface IApplicationManager {
  first_name_kh: string | null;
  last_name_kh: string | null;
  first_name_en: string | null;
  last_name_en: string | null;
  dob: string | null;
  nationality_code: string | null;
  gender: string | null;
  id_card: string | null;
  issued_date: string | null;
  expired_date: string | null;
  address: IApplicationAddress;
  contact: IApplicationContact;
  id_docs: IFileRef[];
  photo_doc: IFileRef | null;
}

export interface IBusinessActivity {
  business_objective_code?: string;
  business_activity_code?: string;
  description?: string;
  is_main: boolean;
}

export interface IApplication {
  single_id: string;
  name_kh: string;
  name_en: string;
  address: IApplicationAddress;
  contact: IApplicationContact;
  property: { is_rent: boolean; rental_fee?: number; latitude?: number; longitude?: number };
  business_activities: IBusinessActivity[];
  parent_company_name?: string;
  parent_company_name_kh?: string;
  parent_company_name_en?: string;
  parent_commercial_registration_number?: string;
  parent_registration_date?: string;
  manager: IApplicationManager;
  documents: IFileRef[];
  decision_date?: string;
  status: string;
  department: Types.ObjectId | null;
  user: Types.ObjectId | null;
  applicant: Types.ObjectId | null;
  approvedAt?: Date | null;
  cert_id?: string | null;
}

export type ApplicationDocument = Document & IApplication;

const schema = new Schema(
  {
    single_id: { type: String, required: true, unique: true },
    name_kh: { type: String, required: true },
    name_en: { type: String, required: true },
    address: { type: AddressSchema, default: () => ({}) },
    contact: { type: ContactSchema, default: () => ({}) },
    property: {
      is_rent: { type: Boolean, default: false },
      rental_fee: { type: Number, default: null },
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
    },
    business_activities: { type: [BusinessActivitySchema], default: [] },
    parent_company_name: { type: String, default: null },
    parent_company_name_kh: { type: String, default: null },
    parent_company_name_en: { type: String, default: null },
    parent_commercial_registration_number: { type: String, default: null },
    parent_registration_date: { type: String, default: null },
    manager: { type: ManagerSchema, default: () => ({}) },
    documents: { type: [FileRefSchema], default: [] },
    decision_date: { type: String, default: null },
    status: { type: String, enum: Object.values(APP_STATUS), default: APP_STATUS.DRAFT },
    department: { type: Types.ObjectId, ref: "departments", default: null },
    user: { type: Types.ObjectId, ref: "users", default: null },
    applicant: { type: Types.ObjectId, ref: "applicants", default: null },
    approvedAt: { type: Date, default: null },
    cert_id: { type: String, default: null },
  },
  { timestamps: true },
);

export default model<ApplicationDocument>("applications", schema, "applications");
