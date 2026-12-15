import GetUserMeController from "@/features/user/controllers/user-get-me-controller.js";
import RefreshUserController from "@/features/user/controllers/user-refresh-controller.js";
import SignInUserController from "@/features/user/controllers/user-signin-controller.js";
import SignUserOutController from "@/features/user/controllers/user-signout-controller.js";
import SignUpUserController from "@/features/user/controllers/user-signup-controller.js";

const UserControllers = {
  SignUp: new SignUpUserController(),
  SignIn: new SignInUserController(),
  SignOut: new SignUserOutController(),
  Refresh: new RefreshUserController(),
  GetMe: new GetUserMeController(),
};

export default UserControllers;
