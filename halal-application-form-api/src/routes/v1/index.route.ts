import authRoute from "./auth.route";
import profileRoute from "./profile.route";
import applicationRoute from "./application.route";
import requestRoute from "./request.route";
import paymentRoute from "./payment.route";
import notificationRoute from "./notification.route";
import certificateRoute from "./certificate.route";
import provinceRoute from "./province.route";
import districtRoute from "./district.route";
import communeRoute from "./commune.route";
import villageRoute from "./village.route";
import nationalityRoute from "./nationality.route";
import foodCategoryRoute from "./food-category.route";
import fileUploadRoute from "./file-upload.route";
import adminApplicationRoute from "./admin/application.route";
import adminRequestRoute from "./admin/request.route";
import adminDecidedRecordRoute from "./admin/decided-record.route";
import adminActivityRoute from "./admin/activity.route";
import adminNotificationRoute from "./admin/notification.route";
import adminNotificationTemplateRoute from "./admin/notification-template.route";
import adminHalalCertificateRoute from "./admin/halal-certificate.route";
import adminApplicationTrackingRoute from "./admin/application-tracking.route";
import adminRequestTrackingRoute from "./admin/request-tracking.route";
import adminDepartmentRoute from "./admin/department.route";
import adminFoodCategoryRoute from "./admin/food-category.route";
import adminSignatureSealRoute from "./admin/signature-seal.route";
import adminUserRoute from "./admin/user.route";
import adminApplicantRoute from "./admin/applicant.route";
import adminAdministratorRoute from "./admin/administrator.route";
import adminRoleRoute from "./admin/role.route";
import adminProfileRoute from "./admin/profile.route";

// Route-array mounting convention (template: routes/v1/index.route.ts).
export default [
  ...authRoute,
  ...profileRoute,
  ...applicationRoute,
  ...requestRoute,
  ...paymentRoute,
  ...notificationRoute,
  ...certificateRoute,
  ...provinceRoute,
  ...districtRoute,
  ...communeRoute,
  ...villageRoute,
  ...nationalityRoute,
  ...foodCategoryRoute,
  ...fileUploadRoute,
  ...adminApplicationRoute,
  ...adminRequestRoute,
  ...adminDecidedRecordRoute,
  ...adminActivityRoute,
  ...adminNotificationRoute,
  ...adminNotificationTemplateRoute,
  ...adminHalalCertificateRoute,
  ...adminApplicationTrackingRoute,
  ...adminRequestTrackingRoute,
  ...adminDepartmentRoute,
  ...adminFoodCategoryRoute,
  ...adminSignatureSealRoute,
  ...adminUserRoute,
  ...adminApplicantRoute,
  ...adminAdministratorRoute,
  ...adminRoleRoute,
  ...adminProfileRoute,
];
