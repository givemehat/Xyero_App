declare module 'ola' {
  interface OlaObject {
    value: number;
    set(value: number | { value: number }, time?: number): void;
  }

  function Ola(init: number | { value: number }, time?: number): OlaObject;
  export default Ola;
}
