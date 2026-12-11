'use client'

import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Rotate3d, Layers, ArrowLeftRight, Users, Award } from 'lucide-react'
import { useLanguage } from '@/lib/context/LanguageContext'

interface PillarNodeMeta {
  id: number
  code: string
  titleAr: string
  titleEn: string
  captionAr: string
  captionEn: string
  colorHex: string
  targetYaw: number
  targetPitch: number
}

const PILLARS: PillarNodeMeta[] = [
  {
    id: 0,
    code: '01',
    titleAr: 'العملي والمشاريع',
    titleEn: 'Practical Cases',
    captionAr: 'مشروعات وحالات واقعية مرتبطة بمقررات المعهد',
    captionEn: 'Real-world cases tied directly to your courses',
    colorHex: '#F97316',
    targetYaw: 0.35,
    targetPitch: 0.22,
  },
  {
    id: 1,
    code: '02',
    titleAr: 'تبادل المهارات',
    titleEn: 'Skill Exchange',
    captionAr: 'شارك خبرتك وتعلّم مهارات تطبيقية جديدة من زملائك',
    captionEn: 'Share expertise and learn hands-on skills from peers',
    colorHex: '#38BDF8',
    targetYaw: 1.95,
    targetPitch: -0.18,
  },
  {
    id: 2,
    code: '03',
    titleAr: 'التعاون الجماعي',
    titleEn: 'Cross-Dept Teams',
    captionAr: 'فرق متعددة التخصصات لتنفيذ المشاريع المتكاملة',
    captionEn: 'Cross-disciplinary student teams executing projects',
    colorHex: '#14B8A6',
    targetYaw: 3.55,
    targetPitch: 0.28,
  },
  {
    id: 3,
    code: '04',
    titleAr: 'التقييم المستقل',
    titleEn: 'Dual Evaluation',
    captionAr: 'تقييم أكاديمي ومهني مستقل دون دمج الدرجات',
    captionEn: 'Separate academic & company professional review',
    colorHex: '#60A5FA',
    targetYaw: 5.1,
    targetPitch: -0.24,
  },
]

const PILLAR_ICONS = [Layers, ArrowLeftRight, Users, Award]

export default function SanadEcosystem3D() {
  const { lang } = useLanguage()
  const isAr = lang === 'ar'

  const containerRef = useRef<HTMLDivElement | null>(null)
  const [activePillar, setActivePillar] = useState<number>(0)
  const [webglReady, setWebglReady] = useState<boolean>(true)

  const targetRotationRef = useRef<{ yaw: number; pitch: number }>({
    yaw: PILLARS[0].targetYaw,
    pitch: PILLARS[0].targetPitch,
  })
  const activePillarRef = useRef<number>(0)
  const draggingRef = useRef<{
    active: boolean
    lastX: number
    lastY: number
    userInteracted: boolean
  }>({
    active: false,
    lastX: 0,
    lastY: 0,
    userInteracted: false,
  })

  const selectPillar = (index: number) => {
    setActivePillar(index)
    activePillarRef.current = index
    draggingRef.current.userInteracted = true
    targetRotationRef.current = {
      yaw: PILLARS[index].targetYaw,
      pitch: PILLARS[index].targetPitch,
    }
  }

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let renderer: THREE.WebGLRenderer | null = null
    let frameId = 0
    let isVisible = true

    const disposables: Array<{ dispose: () => void }> = []

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      })
    } catch {
      setWebglReady(false)
      return
    }

    const width = Math.max(container.clientWidth, 280)
    const height = Math.max(container.clientHeight, 260)

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    container.innerHTML = ''
    container.appendChild(renderer.domElement)
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    renderer.domElement.style.display = 'block'

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100)
    camera.position.set(0, 0.3, 6.2)

    // Balanced Three-Point Studio Lighting tuned for Sanad Navy & Orange
    const ambientLight = new THREE.AmbientLight('#DBEAFE', 1.15)
    scene.add(ambientLight)

    const keyLight = new THREE.DirectionalLight('#FFFFFF', 1.8)
    keyLight.position.set(4, 5, 5)
    scene.add(keyLight)

    const rimLight = new THREE.PointLight('#F97316', 2.4, 16)
    rimLight.position.set(-3.5, 2.2, 3.2)
    scene.add(rimLight)

    const coolFill = new THREE.PointLight('#38BDF8', 1.9, 16)
    coolFill.position.set(3.2, -2.5, -2.5)
    scene.add(coolFill)

    // Root Ecosystem Pivot Group
    const rootGroup = new THREE.Group()
    scene.add(rootGroup)

    // 1. Inner Crystalline Synergy Core
    const coreGeo = new THREE.IcosahedronGeometry(0.92, 1)
    const coreMat = new THREE.MeshStandardMaterial({
      color: '#1E5296',
      emissive: '#123F78',
      emissiveIntensity: 0.45,
      metalness: 0.35,
      roughness: 0.22,
      flatShading: true,
    })
    const coreMesh = new THREE.Mesh(coreGeo, coreMat)
    rootGroup.add(coreMesh)
    disposables.push(coreGeo, coreMat)

    // 2. Geodesic Wireframe Aura wrapping the Core
    const auraGeo = new THREE.IcosahedronGeometry(1.18, 1)
    const auraMat = new THREE.MeshBasicMaterial({
      color: '#60A5FA',
      wireframe: true,
      transparent: true,
      opacity: 0.35,
    })
    const auraMesh = new THREE.Mesh(auraGeo, auraMat)
    rootGroup.add(auraMesh)
    disposables.push(auraGeo, auraMat)

    // Inner glowing nucleus dot
    const nucleusGeo = new THREE.SphereGeometry(0.32, 24, 24)
    const nucleusMat = new THREE.MeshBasicMaterial({
      color: '#F97316',
    })
    const nucleusMesh = new THREE.Mesh(nucleusGeo, nucleusMat)
    rootGroup.add(nucleusMesh)
    disposables.push(nucleusGeo, nucleusMat)

    // 3. Three Interlocking Orbital Rings
    const ringConfigs = [
      { radius: 1.75, tube: 0.022, color: '#38BDF8', tiltX: Math.PI / 2.6, tiltZ: 0.35, opacity: 0.65 },
      { radius: 2.15, tube: 0.026, color: '#F97316', tiltX: -Math.PI / 3.1, tiltZ: -0.55, opacity: 0.78 },
      { radius: 2.48, tube: 0.018, color: '#93C5FD', tiltX: Math.PI / 6.5, tiltZ: 1.05, opacity: 0.45 },
    ]

    const rings: THREE.Mesh[] = []
    for (const cfg of ringConfigs) {
      const ringGeo = new THREE.TorusGeometry(cfg.radius, cfg.tube, 16, 96)
      const ringMat = new THREE.MeshStandardMaterial({
        color: cfg.color,
        emissive: cfg.color,
        emissiveIntensity: 0.35,
        metalness: 0.5,
        roughness: 0.25,
        transparent: true,
        opacity: cfg.opacity,
      })
      const ring = new THREE.Mesh(ringGeo, ringMat)
      ring.rotation.x = cfg.tiltX
      ring.rotation.z = cfg.tiltZ
      rootGroup.add(ring)
      rings.push(ring)
      disposables.push(ringGeo, ringMat)
    }

    // 4. Four Interactive Pillar Satellite Nodes + Connecting Energy Struts
    const nodePositions = [
      new THREE.Vector3(1.82, 0.72, 0.75),
      new THREE.Vector3(-1.72, 0.92, -0.65),
      new THREE.Vector3(-1.45, -1.05, 1.15),
      new THREE.Vector3(1.58, -0.95, -1.08),
    ]

    const nodeMeshes: THREE.Mesh[] = []
    const haloMeshes: THREE.Mesh[] = []

    nodePositions.forEach((pos, idx) => {
      const pillar = PILLARS[idx]
      const nodeGeo = new THREE.OctahedronGeometry(0.24, 1)
      const nodeMat = new THREE.MeshStandardMaterial({
        color: pillar.colorHex,
        emissive: pillar.colorHex,
        emissiveIntensity: idx === 0 ? 0.85 : 0.45,
        metalness: 0.25,
        roughness: 0.2,
      })
      const node = new THREE.Mesh(nodeGeo, nodeMat)
      node.position.copy(pos)
      rootGroup.add(node)
      nodeMeshes.push(node)
      disposables.push(nodeGeo, nodeMat)

      // Soft pulsing halo ring around each node
      const haloGeo = new THREE.TorusGeometry(0.36, 0.015, 12, 48)
      const haloMat = new THREE.MeshBasicMaterial({
        color: pillar.colorHex,
        transparent: true,
        opacity: idx === 0 ? 0.9 : 0.35,
      })
      const halo = new THREE.Mesh(haloGeo, haloMat)
      halo.position.copy(pos)
      halo.lookAt(0, 0, 0)
      rootGroup.add(halo)
      haloMeshes.push(halo)
      disposables.push(haloGeo, haloMat)

      // Subtle glowing line connecting node to core
      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        pos,
      ])
      const lineMat = new THREE.LineBasicMaterial({
        color: pillar.colorHex,
        transparent: true,
        opacity: 0.35,
      })
      const line = new THREE.Line(lineGeo, lineMat)
      rootGroup.add(line)
      disposables.push(lineGeo, lineMat)
    })

    // 5. Constellation Particle Cloud
    const particleCount = 130
    const particlePositions = new Float32Array(particleCount * 3)
    for (let i = 0; i < particleCount; i += 1) {
      const r = 2.6 + Math.random() * 2.2
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      particlePositions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      particlePositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
      particlePositions[i * 3 + 2] = r * Math.cos(phi)
    }
    const particlesGeo = new THREE.BufferGeometry()
    particlesGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(particlePositions, 3)
    )
    const particlesMat = new THREE.PointsMaterial({
      color: '#DBEAFE',
      size: 0.045,
      transparent: true,
      opacity: 0.65,
    })
    const particles = new THREE.Points(particlesGeo, particlesMat)
    scene.add(particles)
    disposables.push(particlesGeo, particlesMat)

    // Pointer interactivity (drag & subtle hover tilt)
    const domEl = renderer.domElement
    const onPointerDown = (e: PointerEvent) => {
      draggingRef.current = {
        active: true,
        lastX: e.clientX,
        lastY: e.clientY,
        userInteracted: true,
      }
      domEl.setPointerCapture(e.pointerId)
    }
    const onPointerMove = (e: PointerEvent) => {
      if (draggingRef.current.active) {
        const dx = e.clientX - draggingRef.current.lastX
        const dy = e.clientY - draggingRef.current.lastY
        draggingRef.current.lastX = e.clientX
        draggingRef.current.lastY = e.clientY
        targetRotationRef.current.yaw += dx * 0.0085
        targetRotationRef.current.pitch = Math.max(
          -0.9,
          Math.min(0.9, targetRotationRef.current.pitch + dy * 0.0065)
        )
      }
    }
    const onPointerUp = (e: PointerEvent) => {
      draggingRef.current.active = false
      if (domEl.hasPointerCapture(e.pointerId)) {
        domEl.releasePointerCapture(e.pointerId)
      }
    }

    domEl.addEventListener('pointerdown', onPointerDown)
    domEl.addEventListener('pointermove', onPointerMove)
    domEl.addEventListener('pointerup', onPointerUp)
    domEl.addEventListener('pointercancel', onPointerUp)

    // ResizeObserver for sharp responsive canvas
    const resizeObserver = new ResizeObserver((entries) => {
      if (!renderer || !entries.length) return
      const rect = entries[0].contentRect
      const w = Math.max(Math.floor(rect.width), 240)
      const h = Math.max(Math.floor(rect.height), 220)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    })
    resizeObserver.observe(container)

    // Pause animation cleanly when offscreen or tab inactive
    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true
      },
      { threshold: 0.05 }
    )
    intersectionObserver.observe(container)

    const clock = new THREE.Clock()

    const renderFrame = () => {
      frameId = window.requestAnimationFrame(renderFrame)
      if (!isVisible || document.hidden || !renderer) return

      const elapsed = clock.getElapsedTime()

      if (!reducedMotion) {
        if (!draggingRef.current.active) {
          targetRotationRef.current.yaw += 0.0028
        }
        coreMesh.rotation.y += 0.004
        coreMesh.rotation.x = Math.sin(elapsed * 0.5) * 0.14
        auraMesh.rotation.y -= 0.003
        auraMesh.rotation.z += 0.002

        rings.forEach((ring, i) => {
          ring.rotation.z += (i % 2 === 0 ? 1 : -1) * 0.0024
        })

        particles.rotation.y = elapsed * 0.03
      }

      // Smooth damping towards target angle
      rootGroup.rotation.y +=
        (targetRotationRef.current.yaw - rootGroup.rotation.y) * 0.08
      rootGroup.rotation.x +=
        (targetRotationRef.current.pitch - rootGroup.rotation.x) * 0.08

      // Highlight active node cleanly
      const activeIdx = activePillarRef.current
      nodeMeshes.forEach((node, idx) => {
        const isCurrent = idx === activeIdx
        const pulse = isCurrent ? 1.24 + Math.sin(elapsed * 3.2) * 0.08 : 0.94
        node.scale.setScalar(pulse)
        node.rotation.y += 0.015
        const mat = node.material as THREE.MeshStandardMaterial
        mat.emissiveIntensity = isCurrent ? 1.0 : 0.42

        const halo = haloMeshes[idx]
        halo.scale.setScalar(isCurrent ? 1.28 + Math.sin(elapsed * 2.5) * 0.06 : 0.92)
        const haloMat = halo.material as THREE.MeshBasicMaterial
        haloMat.opacity = isCurrent ? 0.92 : 0.3
      })

      renderer.render(scene, camera)
    }

    if (reducedMotion) {
      rootGroup.rotation.y = targetRotationRef.current.yaw
      rootGroup.rotation.x = targetRotationRef.current.pitch
      renderer.render(scene, camera)
    } else {
      frameId = window.requestAnimationFrame(renderFrame)
    }

    return () => {
      window.cancelAnimationFrame(frameId)
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      domEl.removeEventListener('pointerdown', onPointerDown)
      domEl.removeEventListener('pointermove', onPointerMove)
      domEl.removeEventListener('pointerup', onPointerUp)
      domEl.removeEventListener('pointercancel', onPointerUp)
      disposables.forEach((item) => item.dispose())
      renderer?.dispose()
    }
  }, [])

  const current = PILLARS[activePillar]

  return (
    <div className="relative rounded-3xl p-2.5 bg-white/10 backdrop-blur-md border border-white/20 shadow-2xl">
      {/* Geometric Kufic Corner Accents */}
      <div
        aria-hidden="true"
        className="hidden sm:block absolute -top-3 -end-3 w-14 h-14 border-t-2 border-e-2 border-sanad-orange rounded-se-2xl pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="hidden sm:block absolute -bottom-3 -start-3 w-14 h-14 border-b-2 border-s-2 border-white/40 rounded-es-2xl pointer-events-none"
      />

      <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#0B162C] via-sanad-navy to-sanad-blue border border-white/10">
        {/* Top Interactive Badge Row */}
        <div className="absolute inset-x-0 top-0 z-20 p-3.5 sm:p-4 flex items-center justify-between gap-2 pointer-events-none">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 px-3 py-1 text-[11px] font-semibold text-orange-200">
            <Rotate3d size={13} className="text-sanad-orange" />
            <span>
              {isAr
                ? 'نموذج ثلاثي الأبعاد تفاعلي — اسحب للتدوير'
                : 'Interactive 3D Ecosystem — Drag to rotate'}
            </span>
          </span>
          <span className="rounded-xl bg-white/10 backdrop-blur-md border border-white/15 px-2.5 py-1 text-[11px] font-bold text-white tabular-nums">
            {current.code}
          </span>
        </div>

        {/* 3D Canvas Container or Safe Fallback */}
        {webglReady ? (
          <div
            ref={containerRef}
            className="w-full h-[300px] sm:h-[340px] cursor-grab active:cursor-grabbing select-none"
            aria-label={
              isAr
                ? 'مجسم منظومة سند التفاعلي ثلاثي الأبعاد'
                : 'Interactive 3D Sanad Synergy Ecosystem'
            }
          />
        ) : (
          <div className="w-full h-[300px] sm:h-[340px] flex flex-col items-center justify-center p-6 text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-sanad-orange/20 border border-sanad-orange/40 flex items-center justify-center">
              <Layers size={28} className="text-sanad-orange" />
            </div>
            <p className="font-kufi text-base font-bold text-white">
              {isAr ? current.titleAr : current.titleEn}
            </p>
            <p className="text-xs text-slate-300 max-w-xs">
              {isAr ? current.captionAr : current.captionEn}
            </p>
          </div>
        )}

        {/* Active Pillar Caption + Interactive Orbit Controls */}
        <div className="relative z-20 border-t border-white/10 bg-[#0B162C]/80 backdrop-blur-md p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-kufi text-sm font-bold text-white">
                {isAr ? current.titleAr : current.titleEn}
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">
                {isAr ? current.captionAr : current.captionEn}
              </p>
            </div>
            <span
              className="w-3 h-3 rounded-full shrink-0 shadow-sm"
              style={{ backgroundColor: current.colorHex }}
            />
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {PILLARS.map((pillar, idx) => {
              const Icon = PILLAR_ICONS[idx]
              const isSelected = activePillar === idx
              return (
                <button
                  key={pillar.id}
                  type="button"
                  onClick={() => selectPillar(idx)}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-[11px] font-semibold transition-all cursor-pointer border ${
                    isSelected
                      ? 'bg-white/15 border-sanad-orange/70 text-white shadow-sm'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon
                    size={14}
                    style={{ color: isSelected ? pillar.colorHex : undefined }}
                  />
                  <span className="truncate w-full text-center">
                    {isAr ? pillar.titleAr : pillar.titleEn}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
