# Docker-Deployment für Vier & Marschländer Partyverleih.
#
#   make docker-build                  # Images bauen (lokale Tags)
#   make docker-up                     # compose up -d --build
#   make docker-down                   # compose down
#   make docker-push                   # bauen + zu Docker Hub pushen
#
# Steuerung über Umgebungsvariablen:
#   VERSION=1.2.0 make docker-push      # Image-Tag (default: latest)
#   REPOSITORY=deinuser/vm-partyverleih make docker-push
#                                       # Hub-Repo (leer = kein Push)
#   make docker-push VERSION=1.0.0 REPOSITORY=user/repo
# Vorraussetzung für den Push: einmalig `docker login`.

VERSION ?= latest
REPOSITORY ?=
FRONTEND_IMAGE ?= vm-partyverleih-frontend
BACKEND_IMAGE ?= vm-partyverleih-backend

# Mit REPOSITORY bekommen die Images den Hub-Prefix (user/repo-image).
HUB_FRONTEND := $(if $(REPOSITORY),$(REPOSITORY)/$(FRONTEND_IMAGE),$(FRONTEND_IMAGE))
HUB_BACKEND := $(if $(REPOSITORY),$(REPOSITORY)/$(BACKEND_IMAGE),$(BACKEND_IMAGE))
export VERSION
export FRONTEND_IMAGE := $(HUB_FRONTEND)
export BACKEND_IMAGE := $(HUB_BACKEND)

.PHONY: docker-build docker-up docker-down docker-push

docker-build:
	docker compose build

docker-up:
	docker compose up -d --build

docker-down:
	docker compose down

docker-push: docker-build
ifeq ($(REPOSITORY),)
	@echo "REPOSITORY ist leer — nichts gepusst."
	@echo "Setze REPOSITORY=<docker-hub-user>/<repo> (und melde dich mit 'docker login' an)."
else
	docker push $(HUB_FRONTEND):$(VERSION)
	docker push $(HUB_BACKEND):$(VERSION)
	@echo "Gepusst: $(HUB_FRONTEND):$(VERSION), $(HUB_BACKEND):$(VERSION)"
endif
