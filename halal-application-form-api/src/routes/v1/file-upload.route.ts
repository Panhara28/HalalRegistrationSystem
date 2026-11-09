import { Route } from "../../utils/route-applier";
import * as FileUploadController from "../../controllers/upload/file-upload.controller";

const routes: Route[] = [
  {
    path: "/files/upload",
    method: "post",
    authentication: true,
    form_data: true,
    handler: FileUploadController.upload,
  },
  {
    path: "/files/upload-document",
    method: "post",
    authentication: true,
    form_data: true,
    handler: FileUploadController.uploadDocument,
  },
  {
    path: "/files/:id/download",
    method: "get",
    authentication: true,
    handler: FileUploadController.download,
  },
];

export default routes;
