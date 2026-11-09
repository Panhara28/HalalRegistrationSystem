import { UserDocument } from "../../models/user.model";
import { ApplicantDocument } from "../../models/applicant.model";

declare global {
  namespace Express {
    interface Request {
      loginUser?: UserDocument & { role_names?: string[] };
      applicant?: ApplicantDocument;
    }
  }
}

export {};
