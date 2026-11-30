import * as THREE from "three";

// The shadow-casting directional light is first in Three's light list. Use its
// shadow map for the graphic cast shadows, including the lip over the teeth.
// Evaluate the bands per pixel so their edges follow the moving silhouette.
export function illfangCel(map: THREE.Texture | null = null, metal = false) {
  const material = new THREE.MeshToonMaterial({
    map,
    vertexColors: true,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  material.customProgramCacheKey = () =>
    metal ? "illfang-metal" : "illfang-hide";
  material.onBeforeCompile = (shader) => {
    if (metal)
      shader.fragmentShader = "#define ILLFANG_METAL\n" + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <shadowmap_pars_fragment>",
        `
        #include <shadowmap_pars_fragment>
        #include <shadowmask_pars_fragment>
        float celEdge(float threshold, float value) {
          float w = clamp(fwidth(value) * 0.65, 0.002, 0.055);
          return smoothstep(threshold - w, threshold + w, value);
        }
      `,
      )
      .replace(
        "#include <opaque_fragment>",
        `
        #if NUM_DIR_LIGHTS > 0
          vec3 key = directionalLights[0].direction;
          vec3 viewDir = normalize(vViewPosition);
          float lit = dot(normal, key);
          float castShadow = smoothstep(0.22, 0.78, getShadowMask());
          float halfTone = celEdge(0.045, lit);
          float lightTone = celEdge(0.49, lit) * castShadow;
          vec3 band = mix(vec3(0.082,0.075,0.18), vec3(0.47,0.37,0.49), halfTone);
          band = mix(band, vec3(1.25,1.04,1.07), lightTone);
          band *= mix(vec3(0.65,0.67,0.79), vec3(1.0), castShadow);
          outgoingLight = diffuseColor.rgb * band;
          #if NUM_DIR_LIGHTS > 1
            float rim = celEdge(0.68, dot(normal, directionalLights[1].direction))
                      * (1.0 - celEdge(0.31, dot(viewDir, normal)));
            outgoingLight += rim * (diffuseColor.rgb * 0.28 + vec3(0.012,0.013,0.024));
          #endif
          #ifdef ILLFANG_METAL
            float glint = celEdge(0.91, dot(normal, normalize(key + viewDir)));
            outgoingLight += castShadow * glint * (0.32 * diffuseColor.rgb + vec3(0.13,0.11,0.079));
          #endif
        #endif
        #include <opaque_fragment>
      `,
      );
  };
  return material;
}
