import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  Color,
  ConeGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  MeshNormalMaterial,
  MeshStandardMaterial,
  MeshToonMaterial,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
  Sphere,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import type {
  AquariumDefinition,
  AquariumShoal,
} from '../world/aquariumSchema';
import { gradientMap } from './materials';
import { aquariumNoise, aquariumPose } from './aquariumMotion';
import {
  aquariumAnimal,
  aquariumSandDepth,
  habitatGeometry,
} from './aquariumModels';

interface ShoalView {
  tank: AquariumDefinition;
  shoal: AquariumShoal;
  mesh: InstancedMesh;
}

const causticField = /* glsl */ `
  float causticLayer(vec2 p, float t) {
    p += 0.32 * vec2(sin(p.y * 1.65 + t * 0.42), cos(p.x * 1.45 - t * 0.36));
    float a = sin(dot(p, vec2(1.75, 0.62)) + sin(p.y * 1.55 + t * 0.34));
    float b = cos(dot(p, vec2(-0.58, 1.56)) + 0.6 * sin(p.x * 1.3 - t * 0.4));
    return pow(max(0.0, 1.0 - abs(a + b) * 1.45), 2.6);
  }
  float caustics(vec2 p, float t) {
    return causticLayer(p, t) * 0.68 + causticLayer(p * 1.62 + vec2(2.7, -1.9), -t * 0.82) * 0.52;
  }
`;

/** Własność zasobów jak w Panorama; żadnego stanu świata fizycznego. */
export class AquariumView {
  readonly root = new Group();
  private readonly shoals: ShoalView[] = [];
  private readonly bubbles: {
    tank: AquariumDefinition;
    mesh: InstancedMesh;
  }[] = [];
  private readonly geometries = new Set<BufferGeometry>();
  private readonly materials = new Set<Material>();
  private readonly time = { value: 0 };
  private readonly dummy = new Object3D();

  constructor(parent: Group, definitions: readonly AquariumDefinition[]) {
    this.root.name = 'living-aquariums';
    parent.add(this.root);
    for (const tank of definitions) this.build(tank);
    this.buildShafts(definitions);
    this.render(0);
  }

  private mesh<G extends BufferGeometry, M extends Material>(
    geometry: G,
    material: M,
  ): Mesh<G, M> {
    this.geometries.add(geometry);
    this.materials.add(material);
    const mesh = new Mesh(geometry, material);
    this.root.add(mesh);
    return mesh;
  }

  /** Materiał przebiegu normalnych z tą samą deformacją wierzchołków co przebieg koloru. */
  private attachNormalDeformation(
    target: Material,
    header: string,
    deformation: string,
    cacheKey: string,
  ): void {
    const normalMat = new MeshNormalMaterial({
      side: DoubleSide,
      toneMapped: false,
    });
    normalMat.customProgramCacheKey = () => `aqNorm:${cacheKey}`;
    normalMat.onBeforeCompile = (shader) => {
      shader.uniforms.aquariumTime = this.time;
      shader.vertexShader =
        header +
        '\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${deformation}`,
        );
      shader.fragmentShader = shader.fragmentShader.replace(
        'gl_FragColor.a = 1.0;',
        'gl_FragColor.a = 0.0;',
      );
    };
    this.materials.add(normalMat);
    target.userData.normalMaterial = normalMat;
  }

  private build(tank: AquariumDefinition): void {
    const { position: p, size: s } = tank;
    // Tylna granica wody: wnętrze akwarium, bez pełnej bryły zasłaniającej faunę.
    const shell = this.mesh(
      new BoxGeometry(s.x, s.y, s.z),
      new ShaderMaterial({
        side: BackSide,
        uniforms: {
          base: { value: new Color(tank.waterColor) },
          timeS: this.time,
          substrate: { value: tank.substrate === false ? 0 : 1 },
        },
        vertexShader: /* glsl */ `
          varying vec3 local;
          void main() {
            local = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 base;
          uniform float timeS, substrate;
          varying vec3 local;
          void main() {
            float h = local.y / ${s.y.toFixed(4)} + 0.5;
            float along = local.z + local.x * 0.63;
            float shaft = pow(0.5 + 0.5 * sin(along * 0.68 + h * 2.5 + 0.4 * sin(along * 1.35 + timeS * 0.16)), 7.0);
            float ridge = 0.12 + 0.06 * sin(along * 0.63) + 0.04 * cos(along * 1.3);
            vec3 topCol = base * 2.05 + vec3(0.045, 0.11, 0.16);
            vec3 c = mix(base * 0.72, topCol, smoothstep(0.06, 1.0, h));
            c += vec3(0.045, 0.075, 0.095) * shaft * (0.3 + 0.7 * h);
            c *= 1.0 - 0.42 * substrate * (1.0 - smoothstep(ridge, ridge + 0.035, h));
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    );
    // Woda jest nieprzezroczysta: jednolita normalna zakrywa obrys geometrii za zbiornikiem,
    // a nie rysuje krawędzi samej powłoki.
    const shellNormals = new MeshNormalMaterial({
      side: BackSide,
      toneMapped: false,
    });
    shellNormals.customProgramCacheKey = () => 'aqShellNormal';
    shellNormals.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader
        .replace('normalize( normal ) * 0.5 + 0.5', 'vec3( 0.5, 0.5, 1.0 )')
        .replace('gl_FragColor.a = 1.0;', 'gl_FragColor.a = 0.0;');
    };
    this.materials.add(shellNormals);
    shell.material.userData.normalMaterial = shellNormals;
    shell.position.set(p.x, p.y, p.z);

    if (tank.floorCausticsY !== undefined) {
      const pool = this.mesh(
        new PlaneGeometry(s.x - 0.6, s.z - 0.6),
        new ShaderMaterial({
          uniforms: { timeS: this.time },
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
          vertexShader: /* glsl */ `
            varying vec2 p;
            varying vec2 coord;
            void main() {
              p = position.xy;
              coord = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }`,
          fragmentShader: /* glsl */ `
            uniform float timeS;
            varying vec2 p;
            varying vec2 coord;
            ${causticField}
            void main() {
              vec2 edge = min(coord, 1.0 - coord);
              float mask = smoothstep(0.01, 0.14, min(edge.x, edge.y));
              float net = caustics(p * 0.52, timeS);
              vec3 warm = vec3(0.86, 0.79, 0.64);
              vec3 sea = vec3(0.46, 0.64, 0.82);
              vec3 tint = mix(sea, warm, smoothstep(0.35, 0.85, net));
              gl_FragColor = vec4(tint, mask * (0.045 + 0.28 * net));
            }`,
        }),
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(p.x, tank.floorCausticsY + 0.009, p.z);
      pool.userData.noOutline = true;
    }

    if (tank.substrate !== false) {
      const sandMat = new MeshStandardMaterial({
        color: tank.sandColor,
        roughness: 0.95,
        emissive: tank.sandColor,
        emissiveIntensity: 0.14,
      });
      sandMat.onBeforeCompile = (shader) => {
        shader.uniforms.aquariumTime = this.time;
        shader.vertexShader =
          'varying vec3 aquariumLocal;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\naquariumLocal = position;',
          );
        shader.fragmentShader =
          'uniform float aquariumTime; varying vec3 aquariumLocal;\n' +
          causticField +
          shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\nfloat caustic = caustics(aquariumLocal.xz * 0.75, aquariumTime);\ntotalEmissiveRadiance += vec3(0.16, 0.21, 0.26) * caustic;',
          );
      };
      sandMat.customProgramCacheKey = () => 'aquarium-sand';
      const sand = this.mesh(
        new BoxGeometry(s.x - 0.1, aquariumSandDepth, s.z - 0.1),
        sandMat,
      );
      sand.position.set(p.x, p.y - s.y / 2 + aquariumSandDepth / 2, p.z);

      const glassSign = Math.abs(p.x) > 4 ? -Math.sign(p.x) : 0;
      const habitatMat = new MeshToonMaterial({
        vertexColors: true,
        gradientMap,
        side: DoubleSide,
        emissive: '#42546c',
        emissiveIntensity: 0.18,
      });
      const habitatHeader =
        'uniform float aquariumTime; attribute float aquariumSway;';
      const habitatDeform = /* glsl */ `
        transformed.x += aquariumSway * sin(position.z * 1.4 + position.y * 2.1 + aquariumTime * 1.65);
        transformed.z += aquariumSway * 0.65 * cos(position.x * 1.3 + position.y * 1.9 + aquariumTime * 1.35);
      `;
      habitatMat.onBeforeCompile = (shader) => {
        shader.uniforms.aquariumTime = this.time;
        shader.vertexShader =
          habitatHeader +
          '\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>\n${habitatDeform}`,
          );
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `outgoingLight = diffuseColor.rgb * 0.42 + outgoingLight * 0.78;
          #include <opaque_fragment>`,
        );
      };
      habitatMat.customProgramCacheKey = () => 'aquarium-habitat';
      this.attachNormalDeformation(
        habitatMat,
        habitatHeader,
        habitatDeform,
        'habitat',
      );
      const habitat = this.mesh(
        habitatGeometry(
          tank.seed,
          tank.habitatCount,
          s,
          (i) => aquariumNoise(tank.seed, i),
          glassSign,
        ),
        habitatMat,
      );
      habitat.position.set(p.x, p.y, p.z);
    }

    for (const [shoalIdx, shoal] of tank.shoals.entries()) {
      const geometry = aquariumAnimal(shoal.species, shoal.color);
      const phases = new Float32Array(shoal.count);
      for (let i = 0; i < phases.length; i++) {
        phases[i] = aquariumNoise(tank.seed + shoalIdx * 37, i) * Math.PI * 2;
      }
      geometry.setAttribute(
        'aquariumPhase',
        new InstancedBufferAttribute(phases, 1),
      );
      const jelly = shoal.species === 'jelly';
      const school = shoal.species === 'school';
      const material = new MeshToonMaterial({
        vertexColors: true,
        gradientMap,
        side: DoubleSide,
        emissive: new Color(jelly ? shoal.color : '#10233c'),
        emissiveIntensity: jelly ? 0.68 : 0.08,
        transparent: jelly,
        opacity: jelly ? 0.78 : 1,
        depthWrite: !jelly,
      });
      const header =
        'uniform float aquariumTime; attribute float aquariumPhase;';
      const beat = `(aquariumTime * ${(shoal.tailBeatHz * Math.PI * 2).toFixed(5)} + aquariumPhase)`;
      const amplitude = shoal.tailAmplitude.toFixed(5);
      const deformation = jelly
        ? `float pulse = sin(${beat}); transformed.xz *= 0.90 + 0.10 * pulse; transformed.y += sin(position.y * 8.5 + ${beat}) * ${amplitude} * max(0.0, 0.25 - position.y);`
        : shoal.species === 'ray'
          ? `transformed.y += sin(abs(position.z) * 3.4 - ${beat}) * ${amplitude} * pow(abs(position.z), 1.25);`
          : shoal.species === 'turtle'
            ? `float finSpan = max(0.0, abs(position.z) - 0.22); transformed.y += sin(${beat}) * ${amplitude} * 1.45 * finSpan; transformed.x += cos(${beat}) * ${amplitude} * 0.55 * finSpan;`
            : `transformed.z += sin(position.x * 6.5 - ${beat}) * ${amplitude} * pow(clamp(0.48 - position.x, 0.0, 1.4), 1.8);`;

      const cacheKey = `${shoal.species}-${shoal.tailBeatHz.toFixed(3)}-${shoal.tailAmplitude.toFixed(3)}`;
      material.customProgramCacheKey = () => `aquarium:${cacheKey}`;
      material.onBeforeCompile = (shader) => {
        shader.uniforms.aquariumTime = this.time;
        shader.vertexShader =
          header +
          '\nvarying float vWaterUp;\n' +
          shader.vertexShader
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>\n${deformation}`,
            )
            .replace(
              '#include <defaultnormal_vertex>',
              `#include <defaultnormal_vertex>
              vec3 aqWorldN = objectNormal;
              #ifdef USE_INSTANCING
                aqWorldN = mat3(instanceMatrix) * aqWorldN;
              #endif
              vWaterUp = normalize(mat3(modelMatrix) * aqWorldN).y;`,
            );
        if (!jelly) {
          // Cel-shading spójny z bronią i rekwizytami: 3 wyraźne stopnie górnego światła wody,
          // miękki limit przeciw przepaleniom i chłodna poświata obrysu; ławica ma srebrzysty błysk brzucha.
          const schoolGlint = school
            ? `float bellyCatch = smoothstep(-0.85, -0.15, vWaterUp) * 0.34 + smoothstep(0.15, 0.75, vWaterUp) * 0.28;
               float flash = step(0.62, dot(normal, normalize(vec3(-0.2, 0.82, 0.45)))) * 0.36;
               outgoingLight += vec3(0.95, 0.92, 0.84) * (bellyCatch + flash);`
            : '';
          shader.fragmentShader =
            'varying float vWaterUp;\n' +
            shader.fragmentShader.replace(
              '#include <opaque_fragment>',
              `{
                vec3 lumaW = vec3(0.299, 0.587, 0.114);
                float lightRatio = dot(outgoingLight, lumaW) / max(dot(diffuseColor.rgb, lumaW), 1e-3);
                outgoingLight *= 1.55 / (1.0 + 0.75 * lightRatio);
                float celBand = vWaterUp > 0.32 ? 1.06 : (vWaterUp > -0.26 ? 0.84 : 0.66);
                outgoingLight = diffuseColor.rgb * (0.48 * celBand) + outgoingLight * (0.58 * celBand);
                float facing = abs(dot(normal, normalize(vViewPosition)));
                outgoingLight += vec3(0.48, 0.62, 0.76) * 0.22 * pow(1.0 - facing, 3.4);
                ${schoolGlint}
              }
              #include <opaque_fragment>`,
            );
        }
      };
      if (!jelly) {
        this.attachNormalDeformation(material, header, deformation, cacheKey);
      } else {
        material.userData.bloom = true;
      }

      const mesh = new InstancedMesh(geometry, material, shoal.count);
      mesh.name = `${tank.id}-${shoal.species}`;
      if (jelly) mesh.userData.noOutline = true;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.boundingSphere = new Sphere(
        new Vector3(p.x, p.y, p.z),
        Math.hypot(s.x, s.y, s.z) / 2,
      );
      this.geometries.add(geometry);
      this.materials.add(material);
      this.root.add(mesh);
      this.shoals.push({ tank, shoal, mesh });
    }

    if (tank.bubbleCount) {
      // Miękkie, lekko przezroczyste perłowe sprite'y bąbelków bez konturu i bez siatki drucianej.
      const geometry = new PlaneGeometry(2, 2);
      const material = new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
        vertexShader: /* glsl */ `
          varying vec2 coord;
          void main() {
            vec4 center = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
            float radius = length(instanceMatrix[0].xyz);
            center.xy += position.xy * radius;
            coord = uv * 2.0 - 1.0;
            gl_Position = projectionMatrix * center;
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 coord;
          void main() {
            float r2 = dot(coord, coord);
            if (r2 > 1.0) discard;
            float r = sqrt(r2);
            float softCore = exp(-3.4 * r2);
            float rim = exp(-22.0 * pow(r - 0.58, 2.0)) * (1.0 - smoothstep(0.68, 1.0, r));
            vec2 dGlint = coord - vec2(-0.24, 0.28);
            float glint = exp(-14.0 * dot(dGlint, dGlint));
            float alpha = (0.18 * softCore + 0.16 * rim + 0.42 * glint) * (1.0 - r2);
            gl_FragColor = vec4(vec3(0.78, 0.88, 0.96), alpha);
          }`,
      });
      material.userData.bloom = false;
      const mesh = new InstancedMesh(geometry, material, tank.bubbleCount);
      mesh.userData.noOutline = true;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.boundingSphere = new Sphere(
        new Vector3(p.x, p.y, p.z),
        Math.hypot(s.x, s.y, s.z) / 2,
      );
      this.geometries.add(geometry);
      this.materials.add(material);
      this.root.add(mesh);
      this.bubbles.push({ tank, mesh });
    }
  }

  private buildShafts(definitions: readonly AquariumDefinition[]): void {
    const total = definitions.reduce((sum, t) => sum + t.shafts, 0);
    if (!total) return;
    const geometry = new ConeGeometry(1, 1, 16, 1, true);
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
      vertexShader: /* glsl */ `
        varying vec3 waterNormal;
        varying vec3 waterView;
        varying vec2 waterUv;
        void main() {
          vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          waterView = -mv.xyz;
          waterNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
          waterUv = uv;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 waterNormal;
        varying vec3 waterView;
        varying vec2 waterUv;
        void main() {
          float edge = abs(dot(normalize(waterNormal), normalize(waterView)));
          float vertical = pow(sin(waterUv.y * 3.14159), 0.75) * (0.45 + 0.55 * waterUv.y);
          gl_FragColor = vec4(0.58, 0.70, 0.84, 0.036 * edge * edge * vertical);
        }`,
    });
    material.userData.bloom = false;
    const mesh = new InstancedMesh(geometry, material, total);
    mesh.userData.noOutline = true;
    const d = this.dummy;
    let idx = 0;
    for (const tank of definitions) {
      const { position: p, size: s } = tank;
      for (let i = 0; i < tank.shafts; i++) {
        d.position.set(
          p.x + (aquariumNoise(tank.seed, i + 30) - 0.5) * s.x * 0.58,
          p.y,
          p.z + (i / Math.max(1, tank.shafts - 1) - 0.5) * s.z * 0.84,
        );
        d.rotation.set(0, 0, 0);
        d.scale.set(1.45, Math.max(0.2, s.y - 0.2), 1.45);
        d.updateMatrix();
        mesh.setMatrixAt(idx++, d.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    this.geometries.add(geometry);
    this.materials.add(material);
    this.root.add(mesh);
  }

  render(timeS: number): void {
    this.time.value = timeS;
    const d = this.dummy;
    for (const { tank, shoal, mesh } of this.shoals) {
      for (let i = 0; i < shoal.count; i++) {
        const pose = aquariumPose(tank, shoal, i, timeS);
        d.position.set(pose.x, pose.y, pose.z);
        if (shoal.species === 'jelly') {
          d.rotation.set(
            Math.sin(timeS * 0.5 + pose.phase) * 0.08,
            pose.phase + timeS * 0.06,
            Math.cos(timeS * 0.45 + pose.phase) * 0.08,
          );
        } else {
          const yaw = Math.atan2(-pose.dz, pose.dx);
          const pitch = Math.atan2(pose.dy, Math.hypot(pose.dx, pose.dz));
          d.rotation.set(pose.bank, yaw, pitch, 'YZX');
        }
        d.scale.setScalar(shoal.scale);
        d.updateMatrix();
        mesh.setMatrixAt(i, d.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (const { tank, mesh } of this.bubbles) {
      const streams = Math.max(3, Math.round(tank.size.z / 5));
      for (let i = 0; i < mesh.count; i++) {
        const n = aquariumNoise(tank.seed, i + 300);
        const stream = i % streams;
        const anchorX =
          (aquariumNoise(tank.seed, stream + 410) - 0.5) * (tank.size.x - 1.2);
        const anchorZ =
          (aquariumNoise(tank.seed, stream + 460) - 0.5) * (tank.size.z - 1.2);
        const jitterX = (aquariumNoise(tank.seed, i + 500) - 0.5) * 0.9;
        const jitterZ = (aquariumNoise(tank.seed, i + 600) - 0.5) * 0.9;
        const rise = (n + timeS * (0.045 + n * 0.035)) % 1;
        const wobble = Math.sin(timeS * 2.1 + n * 18.0) * 0.09 * rise;
        d.position.set(
          tank.position.x +
            Math.max(
              -tank.size.x / 2 + 0.25,
              Math.min(tank.size.x / 2 - 0.25, anchorX + jitterX + wobble),
            ),
          tank.position.y + (rise - 0.5) * (tank.size.y - 0.35),
          tank.position.z +
            Math.max(
              -tank.size.z / 2 + 0.25,
              Math.min(
                tank.size.z / 2 - 0.25,
                anchorZ + jitterZ + wobble * 0.7,
              ),
            ),
        );
        d.quaternion.identity();
        d.scale.setScalar(0.022 + n * 0.038);
        d.updateMatrix();
        mesh.setMatrixAt(i, d.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    this.root.removeFromParent();
    this.root.traverse((object) => {
      if (object instanceof InstancedMesh) object.dispose();
    });
    this.root.clear();
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.geometries.clear();
    this.materials.clear();
    this.shoals.length = 0;
    this.bubbles.length = 0;
  }
}
