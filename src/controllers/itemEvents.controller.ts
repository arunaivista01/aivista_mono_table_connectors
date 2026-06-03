import { RequestHandler } from "express";
import { itemEventsService } from "../services/itemEvents.service";

export const listItemEvents: RequestHandler = async (req, res) => {
  const events = await itemEventsService.list(req.query as Record<string, unknown>);
  res.json({ data: events });
};

export const markItemEventRead: RequestHandler = async (req, res) => {
  const event = await itemEventsService.markRead(req.params.id);
  res.json({ data: event });
};
