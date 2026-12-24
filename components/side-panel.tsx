import { Dialog } from "radix-ui"
import { X } from "lucide-react"
import type { ReactNode } from "react"

export function SidePanel({
  title,
  subtitle,
  dark,
  close,
  children,
}: {
  title: string
  subtitle: string
  dark: boolean
  close: () => void
  children: ReactNode
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="panelShade" />
        <Dialog.Content className={"sidePanel" + (dark ? " dark" : "")} aria-describedby={undefined}>
          <div className="panelHeading between">
            <div>
              <p>{subtitle}</p>
              <Dialog.Title>{title}</Dialog.Title>
            </div>
            <Dialog.Close aria-label="Close">
              <X size={19} />
            </Dialog.Close>
          </div>
          <div className="panelBody">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
