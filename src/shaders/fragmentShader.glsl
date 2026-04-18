uniform vec3 uTargetPos;
uniform float uFadeRadius;
varying float vZ;
varying vec3 vWorldPos;
varying vec3 vViewPos;

void main() {
    if (vViewPos.z > 0.0) discard; // Clip anything behind the camera

    // Map the Z-height (-1.0 to 1.0) to a value between 0.0 and 1.0
    float heightMap = (vZ + 1.0) * 0.5; 
    
    // Create a color gradient: Deep blue for valleys, bright red for peaks
    vec3 color = mix(vec3(0.0, 0.2, 0.8), vec3(1.0, 0.2, 0.2), heightMap);
    
    // Spherical fade out from the target center
    float dist = distance(vWorldPos, uTargetPos);
    float fade = 1.0 - smoothstep(uFadeRadius * 0.5, uFadeRadius, dist);
    
    gl_FragColor = vec4(color, fade);
}
