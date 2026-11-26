/**
 * ============================================================================
 * VOUCHER SERVICE ALIAS (frontend/src/services/voucher.js)
 * ============================================================================
 * Re-exports voucherService from ./voucherService.js
 * ============================================================================
 */

import voucherService, { voucherService as namedVoucherService } from "./voucherService";

export { voucherService, namedVoucherService };
export default voucherService;
