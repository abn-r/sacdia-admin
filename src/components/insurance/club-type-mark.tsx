import Image from "next/image";

import { resolveClubTypeLogoSrc } from "@/lib/clubs/section-logo";

/** Logo of a club type (by name; ids are not a contract) followed by its name. */
export function ClubTypeMark({
  name,
  size = 20,
  bold = false,
}: {
  name: string;
  size?: number;
  bold?: boolean;
}) {
  const logo = resolveClubTypeLogoSrc({ name });
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      {logo ? (
        <Image
          src={logo}
          alt=""
          width={size}
          height={size}
          className="shrink-0 object-contain"
          style={{ height: size, width: "auto" }}
        />
      ) : null}
      <span className={bold ? "truncate font-medium" : "truncate"}>{name}</span>
    </span>
  );
}
