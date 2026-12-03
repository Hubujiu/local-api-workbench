import { mount } from "nsh";
import { Workbench } from "../Workbench";

mount(() => (
  <Workbench session={"http://127.0.0.1:4318/#token=" + "a".repeat(64)} />
));
