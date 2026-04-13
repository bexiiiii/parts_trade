from pydantic import BaseModel

from app.utils.constants import ALL_CITIES_WITH_COUNTRY, KZ_CITIES, PLATFORM_CATEGORIES


class PlatformMetaOut(BaseModel):
    categories: list[str]
    seller_cities: list[str]
    buyer_cities: list[str]


def get_platform_meta() -> PlatformMetaOut:
    return PlatformMetaOut(
        categories=PLATFORM_CATEGORIES,
        seller_cities=KZ_CITIES,
        buyer_cities=ALL_CITIES_WITH_COUNTRY,
    )
