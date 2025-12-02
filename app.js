"use client";

import { OrbitControls, useFBO } from "@react-three/drei";
import { Canvas, useFrame, extend, createPortal } from "@react-three/fiber";
import { useMemo, useRef, useEffect, useState } from "react";
import * as THREE from "three";

import SimulationMaterial from "./simulation_material";

const vertexShader = `
uniform sampler2D uPositions;
uniform float uTime;

void main() {
	vec3 pos = texture2D(uPositions, position.xy).xyz;

	vec4 modelPosition = modelMatrix * vec4(pos, 1.0);
	vec4 viewPosition = viewMatrix * modelPosition;
	vec4 projectedPosition = projectionMatrix * viewPosition;

	gl_Position = projectedPosition;

	gl_PointSize = 3.0;
	// Size attenuation;
	gl_PointSize *= step(1.0 - (1.0/64.0), position.x) + 0.5;
}
`;

const fragmentShader = (
	color = { r: 1, g: 1, b: 1 }
) => `
void main() {
	vec3 color = vec3(${color.r}, ${color.g}, ${color.b});
	gl_FragColor = vec4(color, 1.0);
}
`;

extend({ SimulationMaterial });

const FBOParticles = ({ color = { r: 1, g: 1, b: 1 } }) => {
	const size = 96;

	const points = useRef();
	const simulationMaterialRef = useRef();

	const sceneRef = useRef(new THREE.Scene());
	const cameraRef = useRef(
		new THREE.OrthographicCamera(-1, 1, 1, -1, 1 / Math.pow(2, 53), 1)
	);

	const positions = new Float32Array([
		-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0,
	]);
	const uvs = new Float32Array([0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0]);

	const renderTarget = useFBO(size, size, {
		minFilter: THREE.NearestFilter,
		magFilter: THREE.NearestFilter,
		format: THREE.RGBAFormat,
		stencilBuffer: false,
		type: THREE.FloatType,
	});

	const particlesPosition = useMemo(() => {
		const length = size * size;
		const particles = new Float32Array(length * 3);
		for (let i = 0; i < length; i++) {
			let i3 = i * 3;
			particles[i3 + 0] = (i % size) / size;
			particles[i3 + 1] = i / size / size;
			particles[i3 + 2] = 0; // add explicit z position
		}
		return particles;
	}, [size]);

	const uniforms = useMemo(
		() => ({
			uPositions: {
				value: null,
			},
			uColor: {
				value: new THREE.Color(1, 1, 1),
			},
		}),
		[]
	);

	const initialDataTexture = useMemo(() => {
		const data = new Float32Array(size * size * 4);
		for (let i = 0; i < size * size; i++) {
			data[i * 4 + 0] = (i % size) / size;
			data[i * 4 + 1] = i / size / size;
			data[i * 4 + 2] = 0;
			data[i * 4 + 3] = 1;
		}
		return new THREE.DataTexture(
			data,
			size,
			size,
			THREE.RGBAFormat,
			THREE.FloatType
		);
	}, [size]);

	useFrame((state) => {
		const { gl, clock } = state;

		gl.setRenderTarget(renderTarget);
		gl.clear();
		gl.render(sceneRef.current, cameraRef.current);
		gl.setRenderTarget(null);

		// set initial texture if positions haven't been set yet
		if (!points.current.material.uniforms.uPositions.value) {
			points.current.material.uniforms.uPositions.value = initialDataTexture;
		} else {
			points.current.material.uniforms.uPositions.value = renderTarget.texture;
		}

		simulationMaterialRef.current.uniforms.uTime.value = clock.elapsedTime;
	});

	return (
		<>
			{createPortal(
				<mesh>
					<simulationMaterial ref={simulationMaterialRef} args={[size]} />
					<bufferGeometry>
						<bufferAttribute
							attach="attributes-position"
							count={positions.length / 3}
							array={positions}
							itemSize={3}
						/>
						<bufferAttribute
							attach="attributes-uv"
							count={uvs.length / 2}
							array={uvs}
							itemSize={2}
						/>
					</bufferGeometry>
				</mesh>,
				sceneRef.current
			)}
			<points ref={points}>
				<bufferGeometry>
					<bufferAttribute
						attach="attributes-position"
						count={particlesPosition.length / 3}
						array={particlesPosition}
						itemSize={3}
					/>
				</bufferGeometry>
				<shaderMaterial
					blending={THREE.AdditiveBlending}
					depthWrite={false}
					fragmentShader={fragmentShader(color)}
					vertexShader={vertexShader}
					uniforms={uniforms}
				/>
			</points>
		</>
	);
};

const Scene = ({ colorClass = "text-white", scale = 1 }) => {
	const [color, setColor] = useState({ r: 1, g: 1, b: 1 });
	const colorRef = useRef(null);

	useEffect(() => {
		if (colorRef.current) {
			const style = getComputedStyle(colorRef.current);
			const rgb = style.color.match(/\d+/g);
			if (rgb && rgb.length >= 3) {
				setColor({
					r: parseInt(rgb[0], 10) / 255,
					g: parseInt(rgb[1], 10) / 255,
					b: parseInt(rgb[2], 10) / 255,
				});
			}
		}
	}, [colorClass]);

	// const defaultDistance = Math.sqrt(1.5 * 1.5 + 1.5 * 1.5 + 2.5 * 2.5); // ≈ 3.279
	// const minDistance = defaultDistance * 0.7; // 30% closer than default
	// const maxDistance = defaultDistance * 1.3; // 30% farther than default

	const cameraPosition = [2 / 1.2, 2 / 1.2, 2.5 / 1.2]; // [~1.67, ~1.67, ~2.08]
	const defaultDistance = Math.sqrt(
		cameraPosition[0] * cameraPosition[0] +
			cameraPosition[1] * cameraPosition[1] +
			cameraPosition[2] * cameraPosition[2]
	);
	const minDistance = defaultDistance * 0.8;
	const maxDistance = defaultDistance * 1.2;

	return (
		<div className={`relative w-full h-full items-center justify-center text-current`}>
			{/* Hidden span to extract color from Tailwind class */}
			<span ref={colorRef} className={`${colorClass} hidden`} />
			<Canvas
				camera={{
					position: cameraPosition,
					fov: 75,
					near: 0.1,
					far: 1000,
				}}
				style={{ touchAction: 'none' }}
			>
				<FBOParticles color={color} />
				<OrbitControls 
					enableZoom={false}
					enablePan={false}
					enableRotate={true}
					enableDamping={true}
					dampingFactor={0.05}
					rotateSpeed={0.5}
					target={[0, 0, 0]}
					up={[0.5, 1, 0.5]}
					minDistance={minDistance}
					maxDistance={maxDistance}
				/>
			</Canvas>
		</div>
	);
};

export default Scene;