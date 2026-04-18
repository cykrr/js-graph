import { Visualizer } from './visualizer';
import { compileMathToGLSL } from './mathCompiler';

document.addEventListener('DOMContentLoaded', () => {
    const visualizer = new Visualizer(document.body);
    visualizer.animate(0);

    const toggleBtn = document.getElementById('toggleMode') as HTMLButtonElement;
    if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
            visualizer.toggleMode(toggleBtn);
        });
    }

    const inputEl = document.getElementById('mathInput') as HTMLInputElement;
    const errorEl = document.getElementById('mathError') as HTMLSpanElement;

    if (inputEl && errorEl) {
        const updateFunction = () => {
            try {
                const glsl = compileMathToGLSL(inputEl.value);
                visualizer.updateFunction(glsl);
                errorEl.style.display = 'none';
            } catch (err: any) {
                errorEl.textContent = err.message;
                errorEl.style.display = 'inline';
            }
        };

        inputEl.addEventListener('input', updateFunction);
        // Initialize with default value
        updateFunction();
    }
});
