all : up
ARGS ?=

export DATA_DIR = /home/rpetit

VOLUMES = \
	$(DATA_DIR)/data/db_volume \
	$(DATA_DIR)/data/web_volume

up: $(VOLUMES)
	@docker compose -f ./srcs/compose.yaml up -d $(ARGS)

start: $(VOLUMES)
	@docker compose -f ./srcs/compose.yaml start $(ARGS)

build:
	@docker compose -f ./srcs/compose.yaml build $(ARGS) --no-cache

down:
	@docker compose -f ./srcs/compose.yaml down $(ARGS)

boom: down
	@docker compose -f ./srcs/compose.yaml down --rmi all $(ARGS)

nuke: boom
	@docker system prune -af --volumes

kvm:
	@qemu-system-x86_64 \
	-enable-kvm \
	-m 4G \
	-smp 4 \
	-cpu host \
	-hda /sgoinfre/rpetit/inception/kvm.qcow2 \
	-daemonize \
	-netdev user,id=net0,hostfwd=tcp::2222-:22 \
	-device virtio-net-pci,netdev=net0 \
	-monitor tcp:127.0.0.1:4444,server,nowait

ssh:
	ssh root@localhost -p 2222

re: down build up

erase: nuke
	rm -rf $(VOLUMES)

poweroff: down
	poweroff

compose:
	docker compose -f ./srcs/compose.yaml $(ARGS)

$(VOLUMES):
	@mkdir -p $(VOLUMES)

.PHONY: all up start build down boom nuke kvm ssh re erase poweroff compose
