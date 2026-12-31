import { describe, expect, it } from "vitest";
import {
  postRegistrationProgress,
  resolveUserStatus,
  userStatusGroup,
  type UserStatusInput,
} from "./status";

const pendingPost = { complete: false, profile_picture_complete: true } as const;

describe("resolveUserStatus precedence", () => {
  const everything: UserStatusInput = {
    active: false,
    invitationPending: true,
    postRegistration: pendingPost,
    consentPending: true,
  };

  it("Desactivada wins over everything", () => {
    expect(resolveUserStatus(everything).key).toBe("inactive");
  });

  it("Invitación pendiente wins over post-registration and consent", () => {
    expect(resolveUserStatus({ ...everything, active: true }).key).toBe("invitationPending");
  });

  it("Post-registro n de 3 wins over consent and carries the step", () => {
    const status = resolveUserStatus({ ...everything, active: true, invitationPending: false });
    expect(status).toEqual({ key: "postRegistration", intent: "warning", step: 1 });
  });

  it("Consentimiento sin verificar wins over Activa", () => {
    const status = resolveUserStatus({
      active: true,
      postRegistration: { complete: true },
      consentPending: true,
    });
    expect(status.key).toBe("consentPending");
  });

  it("Activa when nothing is pending", () => {
    expect(resolveUserStatus({ active: true, postRegistration: { complete: true } }).key).toBe(
      "active",
    );
  });

  it("the list reaches Activa without invitation or consent data", () => {
    expect(resolveUserStatus({ postRegistration: null }).key).toBe("active");
    expect(resolveUserStatus({ active: true }).key).toBe("active");
  });
});

describe("postRegistrationProgress", () => {
  it("counts the steps done", () => {
    expect(postRegistrationProgress({ profile_picture_complete: true, personal_info_complete: true })).toBe(2);
    expect(postRegistrationProgress({})).toBe(0);
  });

  it("a forced complete is 3 of 3 even without the step flags", () => {
    expect(postRegistrationProgress({ complete: true })).toBe(3);
  });

  it("null when the account has none", () => {
    expect(postRegistrationProgress(null)).toBeNull();
    expect(postRegistrationProgress(undefined)).toBeNull();
  });
});

describe("userStatusGroup", () => {
  it("groups the states for the summary cell", () => {
    expect(userStatusGroup(resolveUserStatus({ active: false }))).toBe("off");
    expect(userStatusGroup(resolveUserStatus({ invitationPending: true }))).toBe("todo");
    expect(userStatusGroup(resolveUserStatus({}))).toBe("on");
  });
});
