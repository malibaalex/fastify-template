import BaseMiddleware from "@/core/base/base-middleware.js";
import { USER_MSG } from "@/features/user/utils/user-utils-constants.js";
import UserServices from "@/features/user/services/index.js";
import UserUtils from "@/features/user/utils/index.js";

abstract class UserBaseMiddleware extends BaseMiddleware {
  protected readonly msg = USER_MSG;
  protected readonly Services = UserServices;
  protected readonly Utils = UserUtils;
}

export default UserBaseMiddleware;
