"use client";

import dynamic from "next/dynamic";
import { useRef, useState, useEffect, Suspense } from "react";

const Scene = dynamic(() => import("./app"), {
	ssr: false,
	loading: () => <div></div>,
});

/**
 * AnimationWrapper
 * @param colorClass - Tailwind text color class (e.g., 'text-black', 'text-white'). Default: 'text-white'.
 * @param scale - number, scale factor for the particle animation (default: 1)
 * Example: <AnimationWrapper colorClass="text-black" scale={0.8} />
 */
export default function AnimationWrapper({ colorClass = "text-white", scale = 1 }) {
	const wrapperRef = useRef(null);
	const [visible, setVisible] = useState(false);

	useEffect(() => {
		const observer = new window.IntersectionObserver(
			([entry]) => setVisible(entry.isIntersecting),
			{ threshold: 0, rootMargin: '200px' }
		);
		if (wrapperRef.current) {
			observer.observe(wrapperRef.current);
		}
		return () => {
			if (wrapperRef.current) observer.unobserve(wrapperRef.current);
		};
	}, []);

	return (
		<div 
			ref={wrapperRef}
			style={{ 
				width: "100%", 
				height: "100%",
				touchAction: "none",
				userSelect: "none",
				WebkitUserSelect: "none",
				MozUserSelect: "none",
				msUserSelect: "none",
				pointerEvents: "none"
			}}
			className="touch-none select-none"
		>
			{visible && (
				<Suspense fallback={<div></div>}>
					<Scene colorClass={colorClass} scale={scale} />
				</Suspense>
			)}
		</div>
	);
}

// use as <AnimationWrapper />