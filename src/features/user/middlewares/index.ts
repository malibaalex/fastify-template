import AuthenticatedUser from "@/features/user/middlewares/user-authenticated.js";
import CheckExistingUserEmail from "@/features/user/middlewares/user-check-email.js";

const UserMiddlewares = {
  AuthenticatedUser: new AuthenticatedUser(),
  CheckExistingEmail: new CheckExistingUserEmail(),
};

export default UserMiddlewares;
