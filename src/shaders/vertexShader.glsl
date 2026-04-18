uniform float uTime;
uniform vec3 uTargetPos;
uniform float uFadeRadius;
uniform mat4 uProjInverse;
uniform mat4 uViewInverse;
uniform bool uIs2DMode;

varying float vZ;
varying vec3 vWorldPos;
varying vec3 vViewPos;

void main() {
    // Unproject NDC to world space to create a ray
    vec4 ndcNear = vec4(position.xy, -1.0, 1.0);
    vec4 viewNear = uProjInverse * ndcNear;
    viewNear /= viewNear.w;
    vec3 rayOrigin = (uViewInverse * viewNear).xyz;

    vec4 ndcFar = vec4(position.xy, 1.0, 1.0);
    vec4 viewFar = uProjInverse * ndcFar;
    viewFar /= viewFar.w;
    vec3 rayFar = (uViewInverse * viewFar).xyz;

    vec3 rayDir = normalize(rayFar - rayOrigin);
    
    float t;
    if (uIs2DMode) {
        // Intersect with Y=0 plane
        if (abs(rayDir.y) < 0.0001) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
        }
        t = -rayOrigin.y / rayDir.y;
    } else {
        // Intersect with Z=0 plane
        if (abs(rayDir.z) < 0.0001) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
        }
        t = -rayOrigin.z / rayDir.z;
    }
    
    // If looking away from the plane
    if (t < 0.0) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // Discard
        return;
    }
    
    // Calculate hit point on the evaluation plane
    vec3 worldPos = rayOrigin + t * rayDir;
    
    // --- THE MATH HAPPENS HERE ---
    // z = sin(x) animated over time
    worldPos.z = sin(worldPos.x + uTime);
    // -----------------------------

    vWorldPos = worldPos;
    vZ = worldPos.z; // Save the height to calculate color later
    
    vec4 viewPos = viewMatrix * vec4(worldPos, 1.0);
    vViewPos = viewPos.xyz;
    
    // Project the 3D position onto the 2D screen
    gl_Position = projectionMatrix * viewPos;
    gl_PointSize = 3.0; // Size of the dots
}
