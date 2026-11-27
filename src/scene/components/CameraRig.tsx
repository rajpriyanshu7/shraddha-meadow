import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { evaluateDroneCamera } from '../math/cameraPath';

interface CameraRigProps {
  progressRef: React.MutableRefObject<number>;
  targetProgressRef: React.MutableRefObject<number>;
  isPlaying: boolean;
  exploreMode: boolean;
  onProgressTick: (p: number) => void;
  onReachedEnd: () => void;
}

const DURATION_SECONDS = 32;

/**
 * Smooth cinema drone camera controller with:
 * - Auto-playing spline flight (Flowers -> "BABY" Drone View -> Mountains -> Moon & Title)
 * - Responsive mobile portrait / desktop FOV & framing adaptation
 * - Scroll/touch progress scrubbing or free-orbit exploration toggle
 */
export function CameraRig({
  progressRef,
  targetProgressRef,
  isPlaying,
  exploreMode,
  onProgressTick,
  onReachedEnd,
}: CameraRigProps) {
  const { camera, size } = useThree();
  const desiredPos = useRef(new THREE.Vector3());
  const desiredLookAt = useRef(new THREE.Vector3());
  const smoothedLookAt = useRef(new THREE.Vector3(-1.2, 0.58, 18.0));
  const lastReportRef = useRef(0);
  const completedEmittedRef = useRef(false);

  // Initialize camera smoothly on mount
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const fov = evaluateDroneCamera(
      progressRef.current,
      aspect,
      desiredPos.current,
      desiredLookAt.current
    );
    camera.position.copy(desiredPos.current);
    smoothedLookAt.current.copy(desiredLookAt.current);
    camera.lookAt(smoothedLookAt.current);
    if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
      const pCam = camera as THREE.PerspectiveCamera;
      pCam.fov = fov;
      pCam.updateProjectionMatrix();
    }
  }, [camera, progressRef, size.height, size.width]);

  useFrame(({ clock }, rawDelta) => {
    if (exploreMode) return;

    const dt = Math.min(rawDelta, 0.05);

    if (isPlaying) {
      // Smooth continuous cosine pacing: gentle dwell over macro blooms & "BABY", liquid climb up peaks
      const cur = targetProgressRef.current;
      const pace = 0.88 + 0.16 * Math.sin(cur * Math.PI) - 0.12 * Math.exp(-Math.pow((cur - 0.49) / 0.15, 2));
      const next = Math.min(1, cur + (dt / DURATION_SECONDS) * pace);
      targetProgressRef.current = next;

      if (next >= 0.999 && !completedEmittedRef.current) {
        completedEmittedRef.current = true;
        onReachedEnd();
      } else if (next < 0.96) {
        completedEmittedRef.current = false;
      }
    }

    // Butter-smooth frame-rate-independent exponential damping
    progressRef.current = THREE.MathUtils.lerp(
      progressRef.current,
      targetProgressRef.current,
      1 - Math.exp(-dt * 3.8)
    );

    const aspect = size.width / Math.max(1, size.height);
    const targetFov = evaluateDroneCamera(
      progressRef.current,
      aspect,
      desiredPos.current,
      desiredLookAt.current
    );

    // Micro stabilized-gimbal float
    const elapsed = clock.getElapsedTime();
    const swayScale = progressRef.current < 0.28 ? 0.035 : 0.11;
    desiredPos.current.x += Math.sin(elapsed * 0.42) * swayScale;
    desiredPos.current.y += Math.cos(elapsed * 0.56) * swayScale * 0.45;

    const damp = 1 - Math.exp(-dt * 4.4);
    camera.position.lerp(desiredPos.current, damp);
    smoothedLookAt.current.lerp(desiredLookAt.current, damp);
    camera.lookAt(smoothedLookAt.current);

    if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
      const pCam = camera as THREE.PerspectiveCamera;
      if (Math.abs(pCam.fov - targetFov) > 0.03) {
        pCam.fov = THREE.MathUtils.lerp(pCam.fov, targetFov, damp);
        pCam.updateProjectionMatrix();
      }
    }

    // Throttle React HUD updates cleanly to ~15fps so WebGL loop stays locked & stutter-free
    if (elapsed - lastReportRef.current > 0.066) {
      lastReportRef.current = elapsed;
      onProgressTick(progressRef.current);
    }
  });

  if (!exploreMode) return null;

  return (
    <OrbitControls
      enableDamping
      dampingFactor={0.055}
      maxPolarAngle={Math.PI * 0.485}
      minDistance={2.5}
      maxDistance={95}
      target={[0, 1.5, 0]}
    />
  );
}
