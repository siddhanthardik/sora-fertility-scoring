import { authorizeSuperadminRequest } from "@/app/lib/superadminAuth";

export async function authorizeMembershipAdmin(request, { checkOrigin = false } = {}) {
  return authorizeSuperadminRequest(request, { checkOrigin });
}
