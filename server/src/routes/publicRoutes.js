import express from "express";

import {
  listCauses,
  getCauseDetails,
  listNGOs,
  getNGODetails,
  getImpactOverview,
  listImpactStories,
  listCurrencies,
  listCountriesHandler,
  communityMap,
  getFxStatus,
} from "../controllers/publicController.js";

const router = express.Router();

router.get("/causes", listCauses);
router.get("/causes/:slug", getCauseDetails);

router.get("/ngos", listNGOs);
router.get("/ngos/:id", getNGODetails);

router.get("/impact", getImpactOverview);
router.get("/currencies", listCurrencies);
router.get("/countries", listCountriesHandler);
router.get("/community-map", communityMap);
router.get("/fx-status", getFxStatus);
router.get("/stories", listImpactStories);

export default router;