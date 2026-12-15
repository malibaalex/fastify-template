import CookieUtils from "@/features/user/utils/user-utils-cookie.js";
import UserMapper from "@/features/user/utils/user-utils-mapper.js";
import { PasswordUtils } from "@/features/user/utils/user-utils-password.js";
import TokenUtils from "@/features/user/utils/user-utils-token.js";

export { USER_MSG } from "./user-utils-constants.js";

const v1Path = {
  refreshPath: "/api/v1/auth",
};

const UserUtils = {
  Token: new TokenUtils(),
  Cookie: new CookieUtils(v1Path),
  Password: new PasswordUtils(),
  Mapper: new UserMapper(),
};

export default UserUtils;
