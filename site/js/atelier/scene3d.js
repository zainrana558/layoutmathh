import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CAMERA_PRESETS_3D } from './layout3d.js?v=20261216e';
import { createMaterialLibrary, createDraftingPlinthTexture } from './materials3d.js?v=20261216e';

/**
 * Software WebGL detection from GPU renderer string (never UA).
 * Controls rendering cost only while keeping scene geometry & studio lighting identical.
 */
export const isSoftwareGl = (() => {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();
const _dir = new THREE.Vector3();

// Normalized architectural viewing directions per camera preset
const PRESET_DIRECTIONS = {
  iso: new THREE.Vector3(0.76, 0.52, 0.82).normalize(),
  elev: new THREE.Vector3(0.02, 0.14, 1.0).normalize(),
  plan: new THREE.Vector3(0.02, 0.99, 0.12).normalize(),
  detail: new THREE.Vector3(0.68, 0.42, 0.72).normalize(),
};

function readThemePalette() {
  const cs = getComputedStyle(document.documentElement);
  const isDark = document.documentElement.dataset.theme === 'dark';
  const stageBg = cs.getPropertyValue('--at-stage-bg').trim() || (isDark ? '#131922' : '#eef1f5');
  const accent = cs.getPropertyValue('--at-accent').trim() || '#255299';
  const line = cs.getPropertyValue('--at-line').trim() || (isDark ? '#273240' : '#dce1e8');
  return { bg: stageBg, accent, line, isDark };
}

export class Atelier3DViewport {
  constructor(mountEl, { height = 372, mobileHeight = 290, autoRotate = false } = {}) {
    this.mountEl = mountEl;
    this.desktopHeight = height;
    this.mobileHeight = mobileHeight;
    this.height = window.innerWidth <= 640 ? mobileHeight : height;
    this.disposed = false;
    this.renderBusy = false;
    this.renderDirty = false;
    this.frameId = 0;
    this.lastTime = performance.now();

    this.explodeCurrent = 0;
    this.explodeTarget = 0;
    this.wireframe = false;
    this.autoRotateEnabled = autoRotate && !isSoftwareGl;
    this.activePreset = 'iso';
    this.camTransition = null;
    this.modelRoot = null;
    this.explodableGroups = [];
    this.plinthTex = null;
    this.lastFittedAspect = 0;

    const palette = readThemePalette();
    this.palette = palette;

    const measuredW = Math.floor(mountEl.getBoundingClientRect().width || mountEl.clientWidth || 0);
    const width = Math.max(220, measuredW || Math.min(560, Math.max(280, window.innerWidth - 32)));
    const activeH = this.height;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(palette.bg);
    this.scene.fog = new THREE.Fog(palette.bg, 16, 38);

    this.camera = new THREE.PerspectiveCamera(34, width / activeH, 0.1, 100);
    this.camera.position.set(...CAMERA_PRESETS_3D.iso.pos);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = palette.isDark ? 1.0 : 0.96;
    const maxDpr = window.innerWidth <= 640 ? 1.5 : 2;
    this.renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.setSize(width, activeH, false);
    this.renderer.shadowMap.enabled = !isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.className = 'at-3d-canvas';
    this.renderer.domElement.setAttribute('data-testid', 'atelier-3d-canvas');
    this.renderer.domElement.setAttribute('aria-label', 'Interactive 3D architectural model. Drag to orbit, scroll to zoom.');
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.maxWidth = '100%';
    this.renderer.domElement.style.height = `${activeH}px`;
    this.renderer.domElement.style.display = 'block';

    mountEl.innerHTML = '';
    mountEl.appendChild(this.renderer.domElement);

    // Calibrated Studio Environment Map (RoomEnvironment + PMREMGenerator)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envTarget.texture;
    if ('environmentIntensity' in this.scene) {
      this.scene.environmentIntensity = palette.isDark ? 0.58 : 0.62;
    }
    pmrem.dispose();

    // Calibrated Architectural 3-Point Sun + Cool Fill Rig (crisp form contrast, zero blowout)
    this.hemiLight = new THREE.HemisphereLight(0xf2f7ff, 0x6b645c, palette.isDark ? 0.54 : 0.64);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff4e2, palette.isDark ? 1.55 : 1.72);
    this.keyLight.position.set(8.5, 13.5, 8.5);
    if (!isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(1024, 1024);
      this.keyLight.shadow.camera.near = 1;
      this.keyLight.shadow.camera.far = 32;
      const d = 7.2;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xb6cff5, palette.isDark ? 0.68 : 0.56);
    this.rimLight.position.set(-8, 6.5, -7.5);
    this.scene.add(this.rimLight);

    // Material library
    this.matLib = createMaterialLibrary(this.renderer, palette.accent);

    // Architectural Diorama Plinth Pedestal (grounded below y = 0, replaces harsh wireframe GridHelper)
    this.groundGroup = new THREE.Group();
    const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.plinthTex = createDraftingPlinthTexture(palette.isDark, palette.accent, aniso);

    const plinthTopMat = new THREE.MeshStandardMaterial({
      map: this.plinthTex,
      roughness: 0.92,
      metalness: 0.02,
    });
    const plinthSideMat = new THREE.MeshStandardMaterial({
      color: palette.isDark ? 0x1e2836 : 0xcbd3de,
      roughness: 0.78,
      metalness: 0.08,
    });
    this.plinthTopMat = plinthTopMat;
    this.plinthSideMat = plinthSideMat;

    const plinthGeo = new THREE.BoxGeometry(8.2, 0.14, 8.2);
    this.plinthMesh = new THREE.Mesh(plinthGeo, [
      plinthSideMat,
      plinthSideMat,
      plinthTopMat,
      plinthSideMat,
      plinthSideMat,
      plinthSideMat,
    ]);
    this.plinthMesh.position.y = -0.072;
    if (!isSoftwareGl) this.plinthMesh.receiveShadow = true;

    // Subtle crisp architectural chamfer border around plinth
    this.plinthEdge = new THREE.LineSegments(
      new THREE.EdgesGeometry(plinthGeo, 20),
      new THREE.LineBasicMaterial({
        color: palette.isDark ? 0x3b4a5e : 0x9aa6b5,
        transparent: true,
        opacity: 0.55,
      }),
    );
    this.plinthMesh.add(this.plinthEdge);
    this.groundGroup.add(this.plinthMesh);

    // Soft radial contact shadow disc directly on plinth surface
    const shadowPlaneGeo = new THREE.CircleGeometry(3.8, 36);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: this.matLib.materials.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: palette.isDark ? 0.5 : 0.36,
    });
    this.contactShadow = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.003;
    this.groundGroup.add(this.contactShadow);

    if (!isSoftwareGl) {
      const catchGeo = new THREE.PlaneGeometry(8.1, 8.1);
      const catchMat = new THREE.ShadowMaterial({ opacity: palette.isDark ? 0.32 : 0.18 });
      const catchMesh = new THREE.Mesh(catchGeo, catchMat);
      catchMesh.rotation.x = -Math.PI / 2;
      catchMesh.position.y = 0.002;
      catchMesh.receiveShadow = true;
      this.groundGroup.add(catchMesh);
    }

    this.scene.add(this.groundGroup);

    // OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.7, 0);
    this.controls.enableDamping = !isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = true;
    this.controls.minDistance = 2.2;
    this.controls.maxDistance = 22;
    this.controls.maxPolarAngle = Math.PI * 0.488;
    this.controls.autoRotate = this.autoRotateEnabled;
    this.controls.autoRotateSpeed = 0.75;
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.camTransition = null;
    });
    this.controls.addEventListener('change', () => {
      this.requestRender();
    });

    this.resizeObs = new ResizeObserver(() => this.handleResize());
    this.resizeObs.observe(mountEl);
    this._onWinResize = () => this.handleResize();
    window.addEventListener('resize', this._onWinResize, { passive: true });

    this.themeObs = new MutationObserver(() => this.syncTheme());
    this.themeObs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-tool'],
    });
  }

  /**
   * Computes exact trigonometric framing from the current model's live bounding box
   * so tall stairs, wide decks, and exploded assemblies NEVER clip outside the viewport.
   */
  computeFittedCamera(presetId = 'iso') {
    const dir = (PRESET_DIRECTIONS[presetId] || PRESET_DIRECTIONS.iso).clone();
    if (!this.modelRoot) {
      const fallback = CAMERA_PRESETS_3D[presetId] || CAMERA_PRESETS_3D.iso;
      return {
        pos: new THREE.Vector3(...fallback.pos),
        target: new THREE.Vector3(...fallback.target),
      };
    }

    _box.makeEmpty();
    this.modelRoot.updateMatrixWorld(true);
    this.modelRoot.traverse((obj) => {
      if (obj.isMesh && !obj.userData.isCallout) {
        _box.expandByObject(obj);
      }
    });

    if (_box.isEmpty()) {
      return {
        pos: new THREE.Vector3(6.2, 4.4, 6.6),
        target: new THREE.Vector3(0, 0.7, 0),
      };
    }

    _box.getCenter(_center);
    _box.getSize(_size);
    const radius = Math.max(1.15, _size.length() * 0.5);
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const aspect = Math.max(0.55, this.camera.aspect);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const minFov = Math.min(vFov, hFov);

    // Project actual horizontal & vertical extents so wide models + 3D callout plaques stay inside narrow mobile frames
    const halfH = Math.max(0.85, _size.y * 0.54 + Math.max(_size.x, _size.z) * 0.18);
    const halfW = Math.max(1.15, Math.hypot(_size.x, _size.z) * 0.54);
    const distV = halfH / Math.tan(vFov / 2);
    const distH = halfW / Math.tan(hFov / 2);
    const sphereDist = radius / Math.sin(minFov / 2);

    const narrowFactor = aspect < 1.32 ? 1.2 : aspect < 1.52 ? 1.08 : 1.0;
    const baseMargin = presetId === 'detail' ? 0.78 : presetId === 'plan' ? 1.12 : 1.0;
    const dist = Math.max(
      3.1,
      Math.max(sphereDist * 0.96, distV * 1.14, distH * 1.16) * baseMargin * narrowFactor,
    );

    const target = _center.clone();
    // Slight upward framing poise so the diorama + elevated answer plaques sit cleanly in the visual sweet spot
    target.y = Math.max(0.42, target.y + 0.16);
    const pos = target.clone().add(_dir.copy(dir).multiplyScalar(dist));
    return { pos, target };
  }

  syncTheme() {
    if (this.disposed) return;
    const p = readThemePalette();
    this.palette = p;
    this.scene.background = new THREE.Color(p.bg);
    this.scene.fog = new THREE.Fog(p.bg, 16, 38);
    this.renderer.toneMappingExposure = p.isDark ? 1.0 : 0.96;
    if ('environmentIntensity' in this.scene) {
      this.scene.environmentIntensity = p.isDark ? 0.58 : 0.62;
    }
    this.hemiLight.intensity = p.isDark ? 0.54 : 0.64;
    this.keyLight.intensity = p.isDark ? 1.55 : 1.72;
    this.rimLight.intensity = p.isDark ? 0.68 : 0.56;

    if (this.matLib.materials.accent) {
      this.matLib.materials.accent.color.set(p.accent);
    }
    if (this.matLib.materials.dimLine) {
      this.matLib.materials.dimLine.color.set(p.accent);
    }
    if (this.contactShadow && this.contactShadow.material) {
      this.contactShadow.material.opacity = p.isDark ? 0.5 : 0.36;
    }

    // Refresh engraved studio plinth texture for light/dark mode
    if (this.plinthTopMat) {
      const oldTex = this.plinthTex;
      const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      this.plinthTex = createDraftingPlinthTexture(p.isDark, p.accent, aniso);
      this.plinthTopMat.map = this.plinthTex;
      this.plinthTopMat.needsUpdate = true;
      if (oldTex) oldTex.dispose();
    }
    if (this.plinthSideMat) {
      this.plinthSideMat.color.setHex(p.isDark ? 0x1e2836 : 0xcbd3de);
    }
    if (this.plinthEdge && this.plinthEdge.material) {
      this.plinthEdge.material.color.setHex(p.isDark ? 0x3b4a5e : 0x9aa6b5);
    }
    this.requestRender();
  }

  handleResize() {
    if (this.disposed) return;
    const rectW = Math.floor(this.mountEl.getBoundingClientRect().width || this.mountEl.clientWidth || 0);
    if (!rectW) return;
    const w = Math.max(220, rectW);
    const h = window.innerWidth <= 640 ? this.mobileHeight : this.desktopHeight;
    this.height = h;
    this.renderer.domElement.style.height = `${h}px`;
    const newAspect = w / h;
    this.camera.aspect = newAspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);

    // Automatically refit camera when viewport aspect changes (e.g. mobile layout settle or orientation switch)
    if (this.modelRoot && Math.abs(newAspect - this.lastFittedAspect) > 0.05) {
      const fit = this.computeFittedCamera(this.activePreset);
      this.camera.position.copy(fit.pos);
      this.controls.target.copy(fit.target);
      this.controls.update();
      this.camTransition = null;
      this.lastFittedAspect = newAspect;
    }

    this.requestRender();
  }

  setModel(group, { refit = true } = {}) {
    if (this.disposed) return;
    this.clearModel();
    this.modelRoot = group;
    this.explodableGroups = [];

    // Ensure renderer matches live mount container width before computing fitted camera
    const rectW = Math.floor(this.mountEl.getBoundingClientRect().width || this.mountEl.clientWidth || 0);
    if (rectW >= 220) {
      const h = window.innerWidth <= 640 ? this.mobileHeight : this.desktopHeight;
      if (Math.abs(rectW / h - this.camera.aspect) > 0.01 || h !== this.height) {
        this.height = h;
        this.renderer.domElement.style.height = `${h}px`;
        this.camera.aspect = rectW / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(rectW, h, false);
      }
    }

    group.traverse((obj) => {
      if (obj.userData && Array.isArray(obj.userData.explodeOffset)) {
        obj.userData.basePos = obj.position.clone();
        this.explodableGroups.push(obj);
      }
      if (obj.isMesh) {
        if (!isSoftwareGl) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
        if (this.wireframe && obj.material && 'wireframe' in obj.material && !obj.userData.noWireframe) {
          obj.material.wireframe = true;
        }
      }
    });

    this.scene.add(group);
    this.applyExplode(this.explodeCurrent);

    if (refit) {
      const fit = this.computeFittedCamera(this.activePreset);
      this.camera.position.copy(fit.pos);
      this.controls.target.copy(fit.target);
      this.controls.update();
      this.camTransition = null;
      this.lastFittedAspect = this.camera.aspect;
    }

    if (!isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.requestRender();
  }

  clearModel() {
    if (!this.modelRoot) return;
    this.scene.remove(this.modelRoot);
    this.modelRoot.traverse((obj) => {
      if (obj.geometry && typeof obj.geometry.dispose === 'function') {
        obj.geometry.dispose();
      }
      if (obj.material && obj.userData && obj.userData.disposeMaterial) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (obj.userData.disposeTexture && m.map && typeof m.map.dispose === 'function') {
            m.map.dispose();
          }
          if (typeof m.dispose === 'function') m.dispose();
        });
      }
    });
    this.modelRoot = null;
    this.explodableGroups = [];
  }

  setExplode(amount) {
    this.explodeTarget = Math.max(0, Math.min(1, Number(amount) || 0));
    if (isSoftwareGl) {
      this.explodeCurrent = this.explodeTarget;
      this.applyExplode(this.explodeCurrent);
      // Refit smoothly so exploded upper layers never clip off the top!
      const fit = this.computeFittedCamera(this.activePreset);
      this.camera.position.copy(fit.pos);
      this.controls.target.copy(fit.target);
      this.controls.update();
    }
    this.requestRender();
  }

  applyExplode(t) {
    for (let i = 0; i < this.explodableGroups.length; i++) {
      const obj = this.explodableGroups[i];
      const base = obj.userData.basePos;
      const off = obj.userData.explodeOffset;
      if (base && off) {
        obj.position.set(base.x + off[0] * t, base.y + off[1] * t, base.z + off[2] * t);
      }
    }
  }

  setWireframe(enabled) {
    this.wireframe = Boolean(enabled);
    if (this.modelRoot) {
      this.modelRoot.traverse((obj) => {
        if (obj.isMesh && obj.material && 'wireframe' in obj.material && !obj.userData.noWireframe) {
          obj.material.wireframe = this.wireframe;
        }
      });
    }
    this.requestRender();
  }

  setAutoRotate(enabled) {
    this.autoRotateEnabled = Boolean(enabled) && !isSoftwareGl;
    this.controls.autoRotate = this.autoRotateEnabled;
    this.requestRender();
  }

  setCameraPreset(presetId) {
    this.activePreset = PRESET_DIRECTIONS[presetId] ? presetId : 'iso';
    const fit = this.computeFittedCamera(this.activePreset);
    if (isSoftwareGl) {
      this.camera.position.copy(fit.pos);
      this.controls.target.copy(fit.target);
      this.controls.update();
      this.camTransition = null;
      this.requestRender();
      return;
    }
    this.camTransition = {
      pos: fit.pos.clone(),
      target: fit.target.clone(),
    };
    this.requestRender();
  }

  afterDraw(cb) {
    if (this.disposed) return;
    try {
      const gl = this.renderer.getContext();
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            this.frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            this.frameId = window.setTimeout(cb, 80);
          }
        };
        this.frameId = window.setTimeout(poll, 5);
        return;
      }
    } catch {
      // Fallback if WebGL1 context without fenceSync
    }
    this.frameId = window.setTimeout(cb, 80);
  }

  requestRender() {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.frameId = requestAnimationFrame((now) => {
      if (this.disposed) return;
      this.renderDirty = false;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      let needsMore = false;

      if (Math.abs(this.explodeCurrent - this.explodeTarget) > 0.002) {
        this.explodeCurrent = THREE.MathUtils.damp(this.explodeCurrent, this.explodeTarget, 9, dt);
        this.applyExplode(this.explodeCurrent);
        needsMore = true;
      } else if (this.explodeCurrent !== this.explodeTarget) {
        this.explodeCurrent = this.explodeTarget;
        this.applyExplode(this.explodeCurrent);
      }

      if (this.camTransition) {
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.camTransition.pos.x, 7.5, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.camTransition.pos.y, 7.5, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.camTransition.pos.z, 7.5, dt);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.camTransition.target.x, 7.5, dt);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.camTransition.target.y, 7.5, dt);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.camTransition.target.z, 7.5, dt);
        const dist = this.camera.position.distanceTo(this.camTransition.pos) + this.controls.target.distanceTo(this.camTransition.target);
        if (dist < 0.025) {
          this.camera.position.copy(this.camTransition.pos);
          this.controls.target.copy(this.camTransition.target);
          this.camTransition = null;
        } else {
          needsMore = true;
        }
      }

      if (this.controls.enableDamping || this.controls.autoRotate) {
        this.controls.update();
        if (this.controls.autoRotate) needsMore = true;
      }

      this.renderer.render(this.scene, this.camera);

      const done = () => {
        if (this.disposed) return;
        this.renderBusy = false;
        if (this.renderDirty || needsMore) {
          this.requestRender();
        }
      };

      if (isSoftwareGl) this.afterDraw(done);
      else done();
    });
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    if (this.resizeObs) this.resizeObs.disconnect();
    if (this._onWinResize) window.removeEventListener('resize', this._onWinResize);
    if (this.themeObs) this.themeObs.disconnect();
    if (this.controls) this.controls.dispose();
    this.clearModel();
    if (this.plinthTex) this.plinthTex.dispose();
    if (this.groundGroup) {
      this.groundGroup.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material.dispose();
        }
      });
    }
    if (this.envTarget) this.envTarget.dispose();
    if (this.matLib) this.matLib.dispose();
    if (this.renderer) this.renderer.dispose();
  }
}
