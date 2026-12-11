import demographics from "./demographics";
import digitalEquity from "./digitalEquity";
import economy from "./economy";
import education from "./education";
import environment from "./environment";
import housing from "./housing";
import publicHealth from "./publicHealth";
import transportation from "./transportation";
import artsCulture from "./artsCulture";
import municipalFinance from "./municipalFinance";

export { fetchYears, chartSourceIsAcs } from "./shared";

export default {
  demographics,
  "digital-equity": digitalEquity,
  economy,
  education,
  environment,
  housing,
  "public-health": publicHealth,
  transportation,
  "arts-culture": artsCulture,
  "municipal-finance": municipalFinance,
};
