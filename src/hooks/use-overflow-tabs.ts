"use client"

import * as React from "react"

import { useEdgeFade } from "@/hooks/use-edge-fade"

/** Room kept beside the active tab so it never sits under the edge fade. */
const ACTIVE_TAB_INSET = 24

/** Scrolls a tab row just enough to show its active tab clear of the fade. */
export function revealActiveTab(list: HTMLElement) {
  const tab = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
  if (!tab) return
  const box = list.getBoundingClientRect()
  const rect = tab.getBoundingClientRect()
  const start = rect.left - box.left + list.scrollLeft
  const end = start + rect.width
  if (start - ACTIVE_TAB_INSET < list.scrollLeft) {
    list.scrollLeft = Math.max(0, start - ACTIVE_TAB_INSET)
  } else if (end + ACTIVE_TAB_INSET > list.scrollLeft + list.clientWidth) {
    list.scrollLeft = end + ACTIVE_TAB_INSET - list.clientWidth
  }
}

/**
 * A tab row that scrolls sideways on a narrow screen: the clipped edge fades
 * out and the active tab stays in view, again when a tab resizes (counts
 * arrive after the first paint). Spread the result on the tablist, which
 * needs `overflow-x-auto`.
 */
export function useOverflowTabs<T extends HTMLElement = HTMLDivElement>(active: string, tabCount: number) {
  const { attach, element, edges, style } = useEdgeFade<T>()

  React.useEffect(() => {
    if (!element || tabCount === 0) return
    revealActiveTab(element)
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(() => revealActiveTab(element))
    observer.observe(element)
    for (const tab of element.children) observer.observe(tab)
    return () => observer.disconnect()
  }, [element, active, tabCount])

  return {
    ref: attach,
    style,
    "data-overflow-start": edges.start || undefined,
    "data-overflow-end": edges.end || undefined,
  }
}
