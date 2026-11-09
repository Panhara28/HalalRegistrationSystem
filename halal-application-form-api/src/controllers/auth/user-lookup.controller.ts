// Shared JWT-payload lookups for both applicant and internal-user tokens.
// jwt_payload carries {id, kind}: kind distinguishes which collection to
// look the id up in, since applicants and internal users are two distinct
// Mongoose models sharing the same passport-jwt strategies.
import ApplicantModel from "../../models/applicant.model";
import UserModel from "../../models/user.model";

export async function getPrincipalById(id: string, kind: "applicant" | "user") {
  if (kind === "applicant") {
    return ApplicantModel.findById(id);
  }
  return UserModel.findById(id).populate("department");
}
