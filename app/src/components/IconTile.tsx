export type IconTileArea = "portal" | "resources" | "dashboard" | "about" | "external"

export type IconTileIcon =
  | "add"
  | "folder"
  | "search"
  | "map"
  | "list"
  | "account_balance"
  | "groups"
  | "insights"
  | "assessment"
  | "info"
  | "launch"
  | "code"
  | "work"

type IconTileProps = {
  icon: IconTileIcon
  area: IconTileArea
  size?: "md" | "lg"
}

/**
 * A square, colored tile holding one white USWDS icon. Decorative only: the card
 * heading next to it carries the meaning, so the tile is hidden from assistive tech.
 */
export default function IconTile({ icon, area, size = "md" }: IconTileProps) {
  return (
    <span
      className={`pic-icon-tile pic-icon-tile--${size}`}
      data-area={area}
      data-icon={icon}
      aria-hidden="true"
    />
  )
}
