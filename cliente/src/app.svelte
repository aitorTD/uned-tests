<script>
  import Inicio from './pantallas/Inicio.svelte';
  import Importar from './pantallas/Importar.svelte';
  import TestAMedida from './pantallas/TestAMedida.svelte';
  import Sesion from './pantallas/Sesion.svelte';
  import Simulacro from './pantallas/Simulacro.svelte';
  import Resultado from './pantallas/Resultado.svelte';
  import Reportadas from './pantallas/Reportadas.svelte';
  import Datos from './pantallas/Datos.svelte';

  // Navegación explícita: en modo instalado no hay botón Atrás.
  let pantalla = $state('inicio');
  let filtros = $state(null);

  function ir(destino, datos = null) {
    filtros = datos;
    pantalla = destino;
  }
</script>

{#if pantalla === 'inicio'}
  <Inicio {ir} />
{:else if pantalla === 'importar'}
  <Importar {ir} />
{:else if pantalla === 'test-a-medida'}
  <TestAMedida {ir} />
{:else if pantalla === 'sesion'}
  <Sesion {ir} {filtros} />
{:else if pantalla === 'simulacro'}
  <Simulacro {ir} {filtros} />
{:else if pantalla === 'resultado'}
  <Resultado {ir} {filtros} />
{:else if pantalla === 'reportadas'}
  <Reportadas {ir} />
{:else if pantalla === 'datos'}
  <Datos {ir} />
{/if}
