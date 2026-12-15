import FindTokenByUserIdService from "./refresh-token-find-by-user-id.js";
import RevokeTokenService from "./refresh-token-revoke.js";
import RotateRefreshTokenService from "./refresh-token-rotate.js";
import SaveRefreshTokenService from "./refresh-token-save.js";

const RefreshToken = {
  Save: new SaveRefreshTokenService(),
  Rotate: new RotateRefreshTokenService(),
  FindByUserId: new FindTokenByUserIdService(),
  Revoke: new RevokeTokenService(),
};

export default RefreshToken;
