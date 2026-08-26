import {
  getAnnouncements,
  getAnnouncementById,
} from "@/actions/announcement";

class AnnouncementService {
  async getLatest(limit: number = 3) {
    return getAnnouncements({
      offset: 0,
      limit,
    });
  }

  async getAll(
    offset = 0,
    limit = 50,
    priorityFilter?: string | null
  ) {
    return getAnnouncements({
      offset,
      limit,
      priorityFilter,
    });
  }

  async getById(id: string) {
    return getAnnouncementById(id);
  }
}

export const announcementService =
  new AnnouncementService();