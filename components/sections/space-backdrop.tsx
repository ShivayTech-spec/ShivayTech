"use client"

import { memo, useEffect, useRef } from "react"

type Star = { x: number; y: number; r: number; a: number; color: string }

const LAYERS = 3

const TWINKLE_CSS = `
  @keyframes sb-twinkle {
    0%, 100% { opacity: 0.3; }
    50% { opacity: 1; }
  }
  .sb-layer { will-change: opacity; animation: sb-twinkle 4s ease-in-out infinite; }
  .sb-layer-0 { animation-duration: 3s; animation-delay: 0s; }
  .sb-layer-1 { animation-duration: 4.5s; animation-delay: -1.5s; }
  .sb-layer-2 { animation-duration: 6s; animation-delay: -3s; }
  .sb-paused .sb-layer { animation-play-state: paused; will-change: auto; }
  .sb-lite .sb-layer { animation: none; opacity: 0.85; will-change: auto; }
  @media (prefers-reduced-motion: reduce) {
    .sb-layer { animation: none; opacity: 0.8; will-change: auto; }
  }
`

/** Space background. Put it as the first child of a section that has `relative overflow-hidden`. */
export const SpaceBackdrop = memo(function SpaceBackdrop({ lite = false }: { lite?: boolean }) {
	const wrapRef = useRef<HTMLDivElement>(null)
	const canvasRefs = useRef<(HTMLCanvasElement | null)[]>([])
	const layers = lite ? 1 : LAYERS

	useEffect(() => {
		const wrap = wrapRef.current
		const canvases = canvasRefs.current.slice(0, layers).filter(Boolean) as HTMLCanvasElement[]
		if (!wrap || canvases.length !== layers) return

		wrap.classList.toggle("sb-lite", lite)

		const stars: Star[] = Array.from({ length: 180 }, () => {
			const light = Math.random() < 0.18
			const hue = light ? 220 : 216 + Math.random() * 22
			const sat = light ? 25 : 95
			const lum = light ? 85 + Math.random() * 10 : 50 + Math.random() * 25
			return {
				x: Math.random(),
				y: Math.random(),
				r: 0.8 + Math.random() * 1.4,
				a: 0.45 + Math.random() * 0.45,
				color: `hsl(${hue} ${sat}% ${lum}%)`,
			}
		})

		const host = wrap.parentElement ?? wrap
		let raf = 0
		let timer = 0
		let drawnW = 0
		let drawnH = 0

		const draw = () => {
			const w = host.clientWidth
			const h = host.clientHeight
			if (!w || !h) return
			drawnW = w
			drawnH = h

			const density = lite || w < 768 ? 12000 : 9000
			const count = Math.min(stars.length, Math.round((w * h) / density))

			canvases.forEach((canvas, layer) => {
				const ctx = canvas.getContext("2d")
				if (!ctx) return
				canvas.width = w
				canvas.height = h
				canvas.style.width = `${w}px`
				canvas.style.height = `${h}px`

				for (let i = layer; i < count; i += layers) {
					const s = stars[i]
					const x = s.x * w
					const y = s.y * h
					ctx.fillStyle = s.color
					ctx.globalAlpha = s.a * 0.18
					ctx.beginPath()
					ctx.arc(x, y, s.r * 3, 0, Math.PI * 2)
					ctx.fill()
					ctx.globalAlpha = s.a
					ctx.beginPath()
					ctx.arc(x, y, s.r, 0, Math.PI * 2)
					ctx.fill()
				}
			})
		}

		raf = requestAnimationFrame(draw)
		const ro = new ResizeObserver(() => {
			if (host.clientWidth === drawnW && host.clientHeight === drawnH) return
			clearTimeout(timer)
			timer = window.setTimeout(() => {
				cancelAnimationFrame(raf)
				raf = requestAnimationFrame(draw)
			}, 150)
		})
		ro.observe(host)

		let io: IntersectionObserver | undefined
		if (!lite) {
			io = new IntersectionObserver(([e]) => wrap.classList.toggle("sb-paused", !e.isIntersecting))
			io.observe(wrap)
		}

		return () => {
			clearTimeout(timer)
			cancelAnimationFrame(raf)
			ro.disconnect()
			io?.disconnect()
		}
	}, [lite, layers])

	return (
		<div
			ref={wrapRef}
			aria-hidden
			className="pointer-events-none absolute inset-0"
			style={{
	background: "#000000",
}}
		>
			<style>{TWINKLE_CSS}</style>
			{Array.from({ length: layers }, (_, i) => (
				<canvas
					key={i}
					ref={(el) => {
						canvasRefs.current[i] = el
					}}
					className={`sb-layer sb-layer-${i}`}
					style={{ position: "absolute", inset: 0 }}
				/>
			))}
		</div>
	)
})