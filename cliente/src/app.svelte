<script>
  import Inicio from './pantallas/Inicio.svelte';
  import Importar from './pantallas/Importar.svelte';
  import TestAMedida from './pantallas/TestAMedida.svelte';
  import Sesion from './pantallas/Sesion.svelte';
  import Simulacro from './pantallas/Simulacro.svelte';
  import Resultado from './pantallas/Resultado.svelte';
  import Reportadas from './pantallas/Reportadas.svelte';
  import Datos from './pantallas/Datos.svelte';

  // Navegación explícita: en modo instalado no hay botón Atrás del navegador.
  let pantalla = $state('inicio');
  let filtros = $state(null);

  // El contador fuerza una instancia nueva en cada salto. Sin él, ir de
  // «sesión» a «sesión» para empezar otra tanda reutilizaría el componente con
  // el estado de la anterior, y verías la sesión vieja ya terminada.
  let viaje = $state(0);

  function ir(destino, datos = null) {
    filtros = datos;
    pantalla = destino;
    viaje += 1;
  }
</script>

{#key viaje}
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
{/key}
