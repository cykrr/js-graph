import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import vertexShader from './shaders/vertexShader.glsl';
import fragmentShader from './shaders/fragmentShader.glsl';

export class Visualizer {
    private scene: THREE.Scene;
    private activeCamera: THREE.Camera;
    private perspCamera: THREE.PerspectiveCamera;
    private orthoCamera: THREE.OrthographicCamera;
    private renderer: THREE.WebGLRenderer;
    private material: THREE.ShaderMaterial;
    private dotsPersp: THREE.Points;
    private dotsOrtho: THREE.Points;
    private customAxes: THREE.Group;
    private is2DMode: boolean = false;
    private controlsPersp: OrbitControls;
    private controlsOrtho: OrbitControls;
    private gridHelperXZ: THREE.GridHelper;
    private gridHelperXY: THREE.GridHelper;
    private frustumSize: number = 10;

    private setupGridFade(grid: THREE.GridHelper): void {
        const material = grid.material as THREE.LineBasicMaterial;
        material.transparent = true;
        
        // Provide uniform object that we can update externally
        grid.userData = { uniforms: { uTargetPos: { value: new THREE.Vector3() }, uFadeRadius: { value: 100.0 } } };

        material.onBeforeCompile = (shader) => {
            shader.uniforms.uTargetPos = grid.userData.uniforms.uTargetPos;
            shader.uniforms.uFadeRadius = grid.userData.uniforms.uFadeRadius;
            
            shader.vertexShader = shader.vertexShader.replace(
                'void main() {',
                `varying vec3 vWorldPos;
                varying vec3 vViewPos;
                void main() {`
            );
            shader.vertexShader = shader.vertexShader.replace(
                '#include <project_vertex>',
                `#include <project_vertex>
                vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
                vViewPos = mvPosition.xyz;`
            );
            
            shader.fragmentShader = shader.fragmentShader.replace(
                'void main() {',
                `uniform vec3 uTargetPos;
                uniform float uFadeRadius;
                varying vec3 vWorldPos;
                varying vec3 vViewPos;
                void main() {`
            );
            shader.fragmentShader = shader.fragmentShader.replace(
                '#include <premultiplied_alpha_fragment>',
                `#include <premultiplied_alpha_fragment>
                if (vViewPos.z > 0.0) discard;
                float dist = distance(vWorldPos, uTargetPos);
                float fade = 1.0 - smoothstep(uFadeRadius * 0.5, uFadeRadius, dist);
                gl_FragColor.a *= fade;`
            );
        };
    }

    constructor(container: HTMLElement) {
        this.scene = new THREE.Scene();

        // 3D Perspective Camera Setup
        this.perspCamera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.perspCamera.position.set(0, -6, 5);
        this.perspCamera.up.set(0, 0, 1);
        this.perspCamera.lookAt(0, 0, 0);

        // 2D Orthographic Camera Setup
        const aspect = window.innerWidth / window.innerHeight;
        this.orthoCamera = new THREE.OrthographicCamera(
            this.frustumSize * aspect / -2,
            this.frustumSize * aspect / 2,
            this.frustumSize / 2,
            this.frustumSize / -2,
            0.1,
            100000
        );
        // Look from negative Y axis to see XZ plane (z = sin(x) curve)
        this.orthoCamera.position.set(0, -10, 0);
        this.orthoCamera.up.set(0, 0, 1); // Z is up
        this.orthoCamera.lookAt(0, 0, 0);

        // Default to 3D
        this.activeCamera = this.perspCamera;

        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        container.appendChild(this.renderer.domElement);

        this.material = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0.0 },
                uTargetPos: { value: new THREE.Vector3() },
                uFadeRadius: { value: 100.0 },
                uVisibleRadius: { value: 10.0 },
                uProjInverse: { value: new THREE.Matrix4() },
                uViewInverse: { value: new THREE.Matrix4() },
                uIs2DMode: { value: false }
            },
            vertexShader: vertexShader,
            fragmentShader: fragmentShader,
            transparent: true // Allow fading at edges
        });

        // Separate points for 3D and 2D with different densities
        const geometryPersp = new THREE.PlaneGeometry(2, 2, 800, 800); // Dense surface for 3D
        this.dotsPersp = new THREE.Points(geometryPersp, this.material);
        this.dotsPersp.frustumCulled = false;
        this.scene.add(this.dotsPersp);

        const geometryOrtho = new THREE.PlaneGeometry(2, 2, 5000, 10); // High horizontal density for 2D curve
        this.dotsOrtho = new THREE.Points(geometryOrtho, this.material);
        this.dotsOrtho.frustumCulled = false;
        this.dotsOrtho.visible = false;
        this.scene.add(this.dotsOrtho);

        // Infinite, subtle XYZ lines
        this.customAxes = new THREE.Group();
        const axisLength = 100000;
        
        const matX = new THREE.LineBasicMaterial({ color: 0xff4444, transparent: true, opacity: 0.5, depthTest: false });
        const geomX = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-axisLength, 0, 0), new THREE.Vector3(axisLength, 0, 0)]);
        const lineX = new THREE.Line(geomX, matX);
        lineX.renderOrder = 1;
        
        const matY = new THREE.LineBasicMaterial({ color: 0x44ff44, transparent: true, opacity: 0.5, depthTest: false });
        const geomY = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -axisLength, 0), new THREE.Vector3(0, axisLength, 0)]);
        const lineY = new THREE.Line(geomY, matY);
        lineY.renderOrder = 1;
        
        const matZ = new THREE.LineBasicMaterial({ color: 0x4444ff, transparent: true, opacity: 0.5, depthTest: false });
        const geomZ = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, -axisLength), new THREE.Vector3(0, 0, axisLength)]);
        const lineZ = new THREE.Line(geomZ, matZ);
        lineZ.renderOrder = 1;
        
        this.customAxes.add(lineX, lineY, lineZ);
        this.scene.add(this.customAxes);

        // Subtle gray grid on the XZ plane
        this.gridHelperXZ = new THREE.GridHelper(10000, 10000, 0x222222, 0x222222);
        this.setupGridFade(this.gridHelperXZ);
        this.scene.add(this.gridHelperXZ);

        // Subtle gray grid on the XY plane
        this.gridHelperXY = new THREE.GridHelper(10000, 10000, 0x222222, 0x222222);
        this.gridHelperXY.rotation.x = Math.PI / 2;
        this.setupGridFade(this.gridHelperXY);
        this.scene.add(this.gridHelperXY);

        this.controlsPersp = new OrbitControls(this.perspCamera, this.renderer.domElement);
        this.controlsPersp.enableDamping = true;
        this.controlsPersp.dampingFactor = 0.05;

        this.controlsOrtho = new OrbitControls(this.orthoCamera, this.renderer.domElement);
        this.controlsOrtho.enableDamping = true;
        this.controlsOrtho.dampingFactor = 0.05;
        this.controlsOrtho.enableRotate = false; // 2D only pans/zooms
        this.controlsOrtho.mouseButtons.LEFT = THREE.MOUSE.PAN;
        this.controlsOrtho.enabled = false;

        window.addEventListener('resize', this.onWindowResize.bind(this));
    }

    public toggleMode(buttonEl?: HTMLButtonElement): void {
        this.is2DMode = !this.is2DMode;

        if (this.is2DMode) {
            this.activeCamera = this.orthoCamera;
            if (buttonEl) buttonEl.textContent = 'Switch to 3D';
            
            this.controlsPersp.enabled = false;
            this.controlsOrtho.enabled = true;
            
            this.controlsOrtho.target.copy(this.controlsPersp.target);
            
            this.orthoCamera.position.set(
                this.controlsOrtho.target.x,
                this.controlsOrtho.target.y - 10,
                this.controlsOrtho.target.z
            );
            this.orthoCamera.lookAt(this.controlsOrtho.target);
            this.controlsOrtho.update();

            this.dotsPersp.visible = false;
            this.dotsOrtho.visible = true;
        } else {
            this.activeCamera = this.perspCamera;
            if (buttonEl) buttonEl.textContent = 'Switch to 2D';
            
            this.controlsOrtho.enabled = false;
            this.controlsPersp.enabled = true;
            
            this.controlsPersp.target.copy(this.controlsOrtho.target);
            this.controlsPersp.update();

            this.dotsPersp.visible = true;
            this.dotsOrtho.visible = false;
        }
        
        this.onWindowResize();
    }

    public updateFunction(glslFunction: string): void {
        const newVertexShader = vertexShader.replace(
            /worldPos\.z = .*?;/,
            `worldPos.z = ${glslFunction};`
        );
        
        const oldMaterial = this.material;
        
        this.material = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: oldMaterial.uniforms.uTime.value },
                uTargetPos: { value: oldMaterial.uniforms.uTargetPos.value },
                uFadeRadius: { value: oldMaterial.uniforms.uFadeRadius.value },
                uVisibleRadius: { value: oldMaterial.uniforms.uVisibleRadius.value },
                uProjInverse: { value: oldMaterial.uniforms.uProjInverse.value },
                uViewInverse: { value: oldMaterial.uniforms.uViewInverse.value },
                uIs2DMode: { value: oldMaterial.uniforms.uIs2DMode.value }
            },
            vertexShader: newVertexShader,
            fragmentShader: fragmentShader,
            transparent: true
        });
        
        this.dotsPersp.material = this.material;
        this.dotsOrtho.material = this.material;
        oldMaterial.dispose();
    }

    private onWindowResize(): void {
        const width = window.innerWidth;
        const height = window.innerHeight;
        const aspect = width / height;

        this.perspCamera.aspect = aspect;
        this.perspCamera.updateProjectionMatrix();

        this.orthoCamera.left = -this.frustumSize * aspect / 2;
        this.orthoCamera.right = this.frustumSize * aspect / 2;
        this.orthoCamera.top = this.frustumSize / 2;
        this.orthoCamera.bottom = -this.frustumSize / 2;
        this.orthoCamera.updateProjectionMatrix();

        this.renderer.setSize(width, height);
    }

    private updateGrids(): void {
        const controls = this.is2DMode ? this.controlsOrtho : this.controlsPersp;
        this.gridHelperXZ.position.x = Math.round(controls.target.x);
        this.gridHelperXZ.position.z = Math.round(controls.target.z);
        this.gridHelperXY.position.x = Math.round(controls.target.x);
        this.gridHelperXY.position.y = Math.round(controls.target.y);
    }

    public animate(time: DOMHighResTimeStamp): void {
        requestAnimationFrame(this.animate.bind(this));
        this.material.uniforms.uTime.value = time * 0.002;
        
        let fadeRadius = 100.0;
        let visibleRadius = 10.0;
        const targetPos = this.is2DMode ? this.controlsOrtho.target : this.controlsPersp.target;

        if (this.is2DMode) {
            const zoom = Math.max(0.001, this.orthoCamera.zoom);
            this.controlsOrtho.panSpeed = 1.0 + Math.max(0, (1.0 - zoom) * 2.0);
            this.controlsOrtho.update();
            const aspect = window.innerWidth / window.innerHeight;
            visibleRadius = Math.max(this.frustumSize * aspect / zoom, this.frustumSize / zoom);
            fadeRadius = visibleRadius * 30.0;
        } else {
            const dist = this.perspCamera.position.distanceTo(this.controlsPersp.target);
            this.controlsPersp.panSpeed = 1.0 + Math.max(0, dist - 10) * 0.05;
            this.controlsPersp.update();
            const fov = (this.perspCamera.fov * Math.PI) / 180;
            const h = 2 * Math.tan(fov / 2) * dist;
            const w = h * this.perspCamera.aspect;
            visibleRadius = Math.max(w, h);
            fadeRadius = visibleRadius * 25.0;
        }
        
        this.material.uniforms.uTargetPos.value.copy(targetPos);
        this.material.uniforms.uFadeRadius.value = fadeRadius;
        this.material.uniforms.uVisibleRadius.value = visibleRadius;
        this.material.uniforms.uProjInverse.value.copy(this.activeCamera.projectionMatrixInverse);
        this.material.uniforms.uViewInverse.value.copy(this.activeCamera.matrixWorld);
        this.material.uniforms.uIs2DMode.value = this.is2DMode;
        
        if (this.gridHelperXZ.userData.uniforms) {
            this.gridHelperXZ.userData.uniforms.uTargetPos.value.copy(targetPos);
            this.gridHelperXZ.userData.uniforms.uFadeRadius.value = fadeRadius;
        }
        if (this.gridHelperXY.userData.uniforms) {
            this.gridHelperXY.userData.uniforms.uTargetPos.value.copy(targetPos);
            this.gridHelperXY.userData.uniforms.uFadeRadius.value = fadeRadius;
        }

        this.updateGrids();
        this.renderer.render(this.scene, this.activeCamera);
    }
}
