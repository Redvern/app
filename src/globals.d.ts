declare module "*.css" {
  const value: string;
  export default value;
}
declare module "*.png" {
  const value: string;
  export default value;
}
declare module "virtual:plugins" {
  const plugins: import("./api/types").Plugin[];
  export default plugins;
}
declare module "*.js" {
  const value: string;
  export default value;
}
