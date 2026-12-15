#include <stdio.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "driver/i2c_master.h"
#include "driver/gpio.h"

// Sample the three pairs sequentially with one hardware I2C controller.
static i2c_master_bus_handle_t bus;
static i2c_master_dev_handle_t dev[2];
static uint8_t ids[6];

static void open_pair(int pair) {
    i2c_master_bus_config_t cfg = {
        .i2c_port=0, .sda_io_num=8+2*pair, .scl_io_num=9+2*pair,
        .clk_source=I2C_CLK_SRC_DEFAULT, .glitch_ignore_cnt=7,
        .flags.enable_internal_pullup=true
    };
    ESP_ERROR_CHECK(i2c_new_master_bus(&cfg,&bus));
    for (int a=0; a<2; ++a) {
        i2c_device_config_t dc = {
            .device_address=0x68+a, .scl_speed_hz=100000,
            .dev_addr_length=I2C_ADDR_BIT_LEN_7
        };
        ESP_ERROR_CHECK(i2c_master_bus_add_device(bus,&dc,&dev[a]));
    }
}

static void close_pair(int pair) {
    for (int a=0; a<2; ++a) ESP_ERROR_CHECK(i2c_master_bus_rm_device(dev[a]));
    ESP_ERROR_CHECK(i2c_del_master_bus(bus));
    gpio_reset_pin(8+2*pair);
    gpio_reset_pin(9+2*pair);
}

static bool write_reg(int a, uint8_t reg, uint8_t value) {
    uint8_t cmd[]={reg,value};
    return i2c_master_transmit(dev[a],cmd,2,30)==ESP_OK;
}

static int setup(void) {
    int count=0;
    for (int b=0; b<3; ++b) {
        open_pair(b);
        for (int a=0; a<2; ++a) {
            uint8_t reg=0x75,id=0;
            int i=2*b+a;
            if (i2c_master_probe(bus,0x68+a,30)==ESP_OK &&
                i2c_master_transmit_receive(dev[a],&reg,1,&id,1,30)==ESP_OK &&
                (id==0x70 || id==0x68) && write_reg(a,0x6b,1)) {
                ids[i]=id;
                ++count;
            } else {
                ids[i]=0;
            }
        }
        close_pair(b);
    }
    vTaskDelay(pdMS_TO_TICKS(120));
    for (int i=0; i<6; ++i) {
        if (!ids[i] && (i<4 || i<count)) return -1-i;
    }
    for (int b=0; b*2<count; ++b) {
        open_pair(b);
        for (int a=0; a<2 && 2*b+a<count; ++a) {
            if (!write_reg(a,0x6c,0) || !write_reg(a,0x1a,3) ||
                !write_reg(a,0x19,9) || !write_reg(a,0x1b,0) ||
                !write_reg(a,0x1c,0) || (ids[2*b+a]==0x70 && !write_reg(a,0x1d,3))) {
                close_pair(b);
                return -1-2*b-a;
            }
        }
        close_pair(b);
    }
    return count;
}

static int sample(int count, uint8_t data[][14]) {
    uint8_t reg=0x3b;
    for (int b=0; b*2<count; ++b) {
        open_pair(b);
        for (int a=0; a<2 && 2*b+a<count; ++a) {
            int i=2*b+a;
            if (i2c_master_transmit_receive(dev[a],&reg,1,data[i],14,30)!=ESP_OK) {
                close_pair(b);
                return i;
            }
        }
        close_pair(b);
    }
    return -1;
}

void app_main(void) {
    const int order[]={4,3,2,1,0,5};
    const char hex[]="0123456789abcdef";
    int count=setup();
    TickType_t t=xTaskGetTickCount();
    unsigned frames=0;
    while (1) {
        uint8_t data[6][14];
        int error=count<0 ? -count-1 : sample(count,data);
        if (error>=0) {
            printf("ERR,%d,0x%02x\n",error/2+1,104+error%2);
            vTaskDelay(pdMS_TO_TICKS(500));
            count=setup();
            t=xTaskGetTickCount();
            continue;
        }
        if (frames++%50==0) {
            printf("IDS,%02x,%02x,%02x,%02x,%02x,%02x\n",ids[0],ids[1],ids[2],ids[3],ids[4],ids[5]);
        }
        char line[145];
        int j=0;
        for (int slot=0; slot<count; slot++) {
            int i=count==4 ? slot : order[slot];
            for (int k=0; k<12; k++) {
                uint8_t x=data[i][k<6?k+8:k-6];
                line[j++]=hex[x>>4];
                line[j++]=hex[x&15];
            }
        }
        line[j]=0;
        printf("%s,%lu,%s\n",count==4?"DG4":"DG1",(unsigned long)(t*portTICK_PERIOD_MS),line);
        vTaskDelayUntil(&t,pdMS_TO_TICKS(20));
    }
}
