import CreateUserService from "./user-create.js";
import FindUserByEmailService from "./user-find-by-email.js";
import FindUserByIdService from "./user-find-by-id.js";
import UpdateUserService from "./user-update.js";

const User = {
  Create: new CreateUserService(),
  Update: new UpdateUserService(),
  FindByEmail: new FindUserByEmailService(),
  FindById: new FindUserByIdService(),
};

export default User;
